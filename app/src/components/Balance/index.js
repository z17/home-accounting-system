import React, {useEffect, useState} from 'react';
import './Balance.css'
import Utils from "../../Utils";
import BalanceMonthsLine from "../BalanceMonthsLine";
import AddBalanceSource from "../AddBalanceSource";
import Chart from "react-google-charts";
import SourceLine from "../SourceLine";
import strings from "../../models/lang";
import {
    BalanceModel,
    convertSourceData,
    getMonthsArray
} from "../../models/Balance";
import {getCurrencySymbol} from "../../models/Currency";
import BalanceSumLine from "../BalanceSumLine";
import CurrencySelect from "../CurrencySelect";

const electron = window.require('electron');
const ipcRenderer = electron.ipcRenderer;

const accountColors = ['#4781ad', '#329686', '#ce8544', '#8472b2', '#a95f79', '#64854d', '#aab3bd'];
const totalColor = '#142c45';
const monthlyChartArea = {left: 90, right: 24, bottom: 55};

const Balance = ({active, defaultCurrency, currencyRates}) => {

    const [months, setMonths] = useState([]);
    const [sources, setSources] = useState({});
    const [incomes, setIncomes] = useState([]);
    const [displayedCurrency, setDisplayedCurrency] = useState(defaultCurrency);

    useEffect(() => {
        ipcRenderer.send('component-balance-ready');

        ipcRenderer.on('balance-types', function (event, sourceData) {
            const monthsMapIndexToValue = getMonthsArray(sourceData);
            const sourcesInit = convertSourceData(sourceData, defaultCurrency);

            setMonths(monthsMapIndexToValue);
            setSources(sourcesInit);
        });

        ipcRenderer.on('balance-reupdated', function (event, sourceId, month) {
            setSources(current => {
                const source = current[sourceId];
                const months = {...source.months};
                delete months[month];
                return {...current, [sourceId]: {...source, months}};
            });
        });

        ipcRenderer.on('balance-updated', function (event, sourceId, month, sum) {
            setSources(current => {
                const source = current[sourceId];
                return {...current, [sourceId]: {...source, months: {...source.months, [month]: sum}}};
            });
        });

        ipcRenderer.on('balance-inserted', function (event, source) {
            setSources(current => ({
                ...current,
                [source.id]: {
                    id: source.id,
                    name: source.name,
                    months: source.value,
                    currency: source.currency,
                    archived: false,
                }
            }));
        });

        ipcRenderer.on('income-data', function (event, incomes) {
            setIncomes(incomes);
        });

        return () => {
          ipcRenderer.removeAllListeners('balance-types');
          ipcRenderer.removeAllListeners('balance-reupdated');
          ipcRenderer.removeAllListeners('balance-updated');
          ipcRenderer.removeAllListeners('balance-inserted');
          ipcRenderer.removeAllListeners('income-data');
        };
    }, [defaultCurrency]);


    let balanceSum;
    let lastUnEmptyMonth;
    let balanceMaxSum;
    let balanceMaxMonth;
    let isCurrentMonthEmpty;

    let balanceModel = new BalanceModel(sources, months, currencyRates, displayedCurrency, defaultCurrency);

    [balanceSum, lastUnEmptyMonth, isCurrentMonthEmpty] = balanceModel.getBalanceSum();
    const balanceChartArray = balanceModel.getBalanceCompositionChartData(lastUnEmptyMonth, isCurrentMonthEmpty);
    const seriesLabels = balanceChartArray[0].slice(1);
    const totalSeries = seriesLabels.length - 1;
    [balanceMaxSum, balanceMaxMonth] = balanceModel.getBestMonth();
    let balancePieChartArray = balanceModel.getBalancePieChartData(lastUnEmptyMonth);
    let currenciesPieChartArray = balanceModel.getCurrenciesPieChartData(lastUnEmptyMonth);
    let balanceDiffChartArray = balanceModel.getBalanceDiffChartData(isCurrentMonthEmpty);
    let balanceByYearsChartArray = balanceModel.getBalanceByYearsChartData();
    let costsChartArray = balanceModel.getCostsChartData(incomes, isCurrentMonthEmpty);

    const currencyFormat = '#.## ' + getCurrencySymbol(displayedCurrency);
    const monthlyColumnOptions = {
        width: '100%',
        height: 210,
        chartArea: {...monthlyChartArea, top: 15},
        bar: {groupWidth: '60%'},
        colors: ['#4781ad'],
        legend: {position: 'none'},
        vAxis: {
            baseline: 0,
            baselineColor: '#43566a',
            minValue: 0,
            maxValue: 0,
            format: currencyFormat,
        },
    };

    const onChangeCurrency = (event) => {
        setDisplayedCurrency(event.target.value);
    };

    const onArchiveChange = async (id, archived) => {
        const saved = await ipcRenderer.invoke('set-balance-source-archived', id, archived);
        if (saved) {
            setSources(current => current[id]
                ? {...current, [id]: {...current[id], archived}}
                : current);
        }
        return saved;
    };

    const sourcesList = Object.keys(sources);
    sourcesList.sort((a, b) => {
        const archiveOrder = Number(sources[a].archived) - Number(sources[b].archived);
        const firstName = sources[a].name ? sources[a].name : '';
        return archiveOrder || firstName.localeCompare(sources[b].name);
    });

    return <div className={`page ${active ? 'active' : ''}`}>
        <h1>{strings.balance}</h1>
        <div className="balance-currency currency-selector"><span className="balance-currency-label currency-selector-label">{strings.currency}:</span>
                <CurrencySelect defaultValue={displayedCurrency} onChange={onChangeCurrency}/>
        </div>
        <div className="balance-statistic">

            <h2>{strings.balance_chart_title}</h2>
            <div className="balance-chart" id="js-balance-chart">
                {balanceChartArray.length > 1 && <>
                    <ul className="balance-legend">
                        {seriesLabels.map((label, index) => (
                            <li key={index}>
                                <span className={`balance-legend-swatch ${index === totalSeries ? 'balance-legend-line' : ''}`}
                                      style={{backgroundColor: index === totalSeries ? totalColor : accountColors[index]}}
                                      aria-hidden="true"/>
                                {label}
                            </li>
                        ))}
                    </ul>
                    <Chart
                        chartType="ComboChart"
                        loader={<div>Loading Chart</div>}
                        options={{
                            width: '100%',
                            height: 340,
                            chartArea: {...monthlyChartArea, top: 20},
                            colors: accountColors,
                            seriesType: 'bars',
                            isStacked: true,
                            series: {
                                [totalSeries]: {
                                    type: 'line', color: totalColor, lineWidth: 3, pointSize: 4,
                                },
                            },
                            bar: {groupWidth: '65%'},
                            legend: {position: 'none'},
                            vAxis: {format: currencyFormat},
                        }}
                        data={balanceChartArray}
                    />
                </>}
            </div>

            <h2>{strings.balance_chart_diff_title}</h2>
            <div className="balance-chart" id="js-balance-diff-chart">
                {balanceDiffChartArray.length > 1 && <Chart
                    chartType="ColumnChart"
                    loader={<div>Loading Chart</div>}
                    options={monthlyColumnOptions}
                    data={balanceDiffChartArray}
                />}
            </div>

            <h2>{strings.costs_chart_title}</h2>
            <div className="costs-chart" id="js-costs-chart">
                {costsChartArray.length > 1 && <Chart
                    chartType="ColumnChart"
                    loader={<div>Loading Chart</div>}
                    options={monthlyColumnOptions}
                    data={costsChartArray}
                />}
            </div>

            <div className="inline-blocks">
                <div className="balance-chart balance-pie-chart">
                    {balancePieChartArray.length > 1 && <Chart
                        chartType="PieChart"
                        loader={<div>Loading Chart</div>}
                        data={balancePieChartArray}
                        options={{
                            width: '100%',
                            height: 350,
                            pieSliceText: 'label',
                            sliceVisibilityThreshold: 0,
                        }}
                    />}

                    <Chart
                        chartType="PieChart"
                        loader={<div>Loading Chart</div>}
                        data={currenciesPieChartArray}
                        options={{
                            width: '100%',
                            height: 350,
                            pieSliceText: 'label',
                        }}
                    />
                </div>
                <div className="balance-data">
                    <h2>{strings.statistic}</h2>
                    <p className="data-line"><span className="income-data-name">{strings.sum}:</span> <span
                        className="data-value">{Utils.numberWithSpaces(balanceSum)} {getCurrencySymbol(displayedCurrency)}</span></p>
                    <p className="data-line"><span className="income-data-name">{strings.max_sum}:</span> <span
                        className="data-value">{Utils.numberWithSpaces(balanceMaxSum)} {getCurrencySymbol(displayedCurrency)}, {balanceMaxMonth}</span></p>

                    <div className="balance-by-years-chart">
                        <h2>{strings.balance_by_years}</h2>
                        <Chart
                            chartType="ColumnChart"
                            loader={<div>Loading Chart</div>}
                            options={{
                                width: "100%",
                                height: 400,
                                bar: {groupWidth: "95%"},
                                legend: {position: 'none'},
                                animation: {
                                    duration: 500,
                                    easing: 'out',
                                },
                                vAxis: {
                                    minValue: 0,
                                    format: '#.## ' + getCurrencySymbol(displayedCurrency),
                                }
                            }}
                            data={balanceByYearsChartArray}
                        />
                    </div>
                </div>
            </div>
        </div>
        <AddBalanceSource/>
        <article className="balance-items">
            <table className="balance-items-table">
                <tbody>
                   <BalanceMonthsLine months={months}/>
                   {sourcesList.map((sourceKey) => {
                       const source = sources[sourceKey];
                       return <SourceLine key={sourceKey} source={source} months={months} onArchiveChange={onArchiveChange}/>
                   })}
                   <BalanceSumLine sources={sources} months={months} rates={currencyRates} currency={displayedCurrency}/>
                </tbody>
            </table>
        </article>
    </div>
};


export default Balance;
