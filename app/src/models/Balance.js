import moment from "moment";
import Utils from "../Utils";
import strings from "./lang";
import {convertCurrency, getLastMothRates, getNearestRates} from "./Currency";

function BalanceModel(sources, months, rates, neededCurrency, defaultCurrency) {
    this.sources = sources;
    this.months = months;
    this.rates = rates;
    this.currency = neededCurrency;
    this.defaultCurrency = defaultCurrency;
}

function getMonthsArray(sourceData) {
    let firstMonth = moment().startOf('month');
    let lastMonth = moment().startOf('month');

    // search first and last months
    for (let i in sourceData) {
        if (!sourceData.hasOwnProperty(i)) {
            continue;
        }

        let months = Object.keys(sourceData[i].value);
        let monthData = months.map((month) => moment(month, "MMYYYY"));

        [firstMonth, lastMonth] = Utils.calcStartEndDates(firstMonth, lastMonth, monthData);
    }

    const countMonths = lastMonth.diff(firstMonth, 'months', false) + 1;

    // prepare array of all months
    let month = firstMonth.clone();
    const monthsMapIndexToValue = [];
    for (let i = 0; i < countMonths; i++) {
        monthsMapIndexToValue[i] = month.format("MMYYYY");
        month.add(1, 'M');
    }
    return monthsMapIndexToValue;
}


function convertSourceData(sourceData, defaultCurrency) {
    // prepare sources object
    const sourcesInit = {};
    for (let i in sourceData) {
        if (!sourceData.hasOwnProperty(i)) {
            continue;
        }
        const source = sourceData[i];
        sourcesInit[source.id] = {
            id: source.id,
            name: source.name,
            months: source.value,
            currency: source.currency ? source.currency : defaultCurrency,
            archived: source.archived === true,
        };

    }
    return sourcesInit;
}

BalanceModel.prototype.getBalanceSum = function () {
    let balanceSum = 0;
    // search last unempty months
    let lastUnEmptyMonth = null;
    for (let month of this.months.slice().reverse()) {
        for (let source in this.sources) {
            if (this.sources[source].months.hasOwnProperty(month)) {
                lastUnEmptyMonth = month;
                break;
            }
        }
        if (lastUnEmptyMonth !== null) {
            break
        }
    }

    let isCurrentMonthEmpty = true;
    if (lastUnEmptyMonth === moment().format("MMYYYY")) {
        isCurrentMonthEmpty = false;
    }

    const lastMonthRates = getLastMothRates(this.rates, lastUnEmptyMonth);
    for (let sourceId in this.sources) {
        let source = this.sources[sourceId];
        let value = source.months[lastUnEmptyMonth];
        if (value) {
            let convertedSum = convertCurrency(source['currency'], this.currency, value, lastMonthRates);
            balanceSum += convertedSum;
        }
    }

    return [balanceSum, lastUnEmptyMonth, isCurrentMonthEmpty];
}

BalanceModel.prototype.getBestMonth = function () {
    let bestMonth = this.months.map((month) => {
        let sum = 0;
        for (let sourceId in this.sources) {
            let source = this.sources[sourceId];
            if (!source.months.hasOwnProperty(month)) {
                continue;
            }
            let source_value = source.months[month];
            let current_rates = getLastMothRates(this.rates, month);
            sum += convertCurrency(source['currency'], this.currency, source_value, current_rates);
        }
        return [month, sum];
    }).reduce((month1, month2) => {
        if (month1[1] < month2[1]) {
            month1 = month2;
        }
        return month1;
    }, ['', 0]);

    if (bestMonth[1] === 0) {
        return [0, 'Empty'];
    }

    let balanceMaxSum = bestMonth[1];
    let balanceMaxMonth = moment(bestMonth[0], "MMYYYY").format("MMM YYYY");
    return [balanceMaxSum, balanceMaxMonth]
}

BalanceModel.prototype.getBalanceCompositionChartData = function (lastRecordedMonth, isCurrentMonthEmpty) {
    const chartData = [[strings.month]];
    if (!lastRecordedMonth) {
        chartData[0].push(strings.balance_chart_total);
        return chartData;
    }

    const sources = Object.values(this.sources).filter(source => Object.keys(source.months).length > 0);
    const rankingRates = getLastMothRates(this.rates, lastRecordedMonth);
    const topSources = sources
        .filter(source => source.months.hasOwnProperty(lastRecordedMonth))
        .map(source => ({
            source,
            balance: convertCurrency(source.currency, this.currency, source.months[lastRecordedMonth], rankingRates)
        }))
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 6)
        .map(entry => entry.source);
    const topSourceSet = new Set(topSources);
    const otherSources = sources.filter(source => !topSourceSet.has(source));
    chartData[0].push(...topSources.map(source => source.name || '—'));
    if (otherSources.length > 0) {
        chartData[0].push(strings.balance_chart_other);
    }
    chartData[0].push(strings.balance_chart_total);

    const currentMonth = moment().format('MMYYYY');
    for (const month of this.months) {
        if (isCurrentMonthEmpty && month === currentMonth) {
            continue;
        }
        const rates = getLastMothRates(this.rates, month);
        const getAmount = source => source.months.hasOwnProperty(month)
            ? convertCurrency(source.currency, this.currency, source.months[month], rates)
            : 0;
        const amounts = topSources.map(getAmount);
        if (otherSources.length > 0) {
            amounts.push(otherSources.reduce((sum, source) => sum + getAmount(source), 0));
        }
        chartData.push([moment(month, 'MMYYYY').format('MMM YYYY'), ...amounts,
            amounts.reduce((sum, amount) => sum + amount, 0)]);
    }
    return chartData;
};

BalanceModel.prototype.getBalancePieChartData = function (lastUnEmptyMonth) {
    let balancePieChartArray = [["Source", "Sum"]];
    for (let sourceId in this.sources) {
        let source = this.sources[sourceId];
        let value = source.months[lastUnEmptyMonth];
        if (value) {
            let current_rates = getLastMothRates(this.rates, lastUnEmptyMonth);
            let converted_value = convertCurrency(source['currency'], this.currency, value, current_rates);
            balancePieChartArray.push([source.name, converted_value])
        }
    }
    return balancePieChartArray;
}

BalanceModel.prototype.getCurrenciesPieChartData = function (lastUnEmptyMonth) {
    let valuesByCurrency = {}
    for (let sourceId in this.sources) {
        let source = this.sources[sourceId];
        let value = source.months[lastUnEmptyMonth];
        if (value) {
            let current_rates = getLastMothRates(this.rates, lastUnEmptyMonth);
            let converted_value = convertCurrency(source['currency'], this.currency, value, current_rates);
            if (source.currency in valuesByCurrency) {
                valuesByCurrency[source.currency] += converted_value
            } else {
                valuesByCurrency[source.currency] = converted_value
            }
        }
    }
    let currencyPieChartArray = [["Currency", "Sum"]];
    for (let [currency, value] of Object.entries(valuesByCurrency)) {
            currencyPieChartArray.push([currency, value])
    }
    return currencyPieChartArray;
}

BalanceModel.prototype.getBalanceDiffChartData = function (isCurrentMonthEmpty) {
    let chartPartNames = [['month', 'diff']];

    let prevMonthSum = null;
    for (let month of this.months) {
        let month_time = moment(month, "MMYYYY");

        if (isCurrentMonthEmpty && month_time.isSame(moment(), 'month')) {
            continue;
        }

        let monthsSum = 0;
        for (let sourceId in this.sources) {
            let source = this.sources[sourceId];
            if (!source.months.hasOwnProperty(month)) {
                continue;
            }
            let current_rates = getLastMothRates(this.rates, month);
            monthsSum += convertCurrency(source['currency'], this.currency, source.months[month], current_rates);
        }
        const diff = prevMonthSum === null ? 0 : monthsSum - prevMonthSum;
        chartPartNames.push([month_time.format("MMM YYYY"), diff]);
        prevMonthSum = monthsSum;
    }
    return chartPartNames;
}

BalanceModel.prototype.getCostsChartData = function (incomes, isCurrentMonthEmpty) {
    let incomeByMonth = {};
    incomes.forEach(income => {
        const month = moment.unix(income.date).format("MMYYYY");
        const rates = getNearestRates(this.rates, income.date);
        const sum = convertCurrency(income.currency || this.defaultCurrency, this.currency, income.sum, rates);
        incomeByMonth[month] = (incomeByMonth[month] ?? 0) + sum;
    });

    let costsData = [
        [strings.month, strings.cost]
    ];

    let prevBalance = undefined;
    for (let month of this.months) {
        let month_time = moment(month, "MMYYYY");

        if (isCurrentMonthEmpty && month_time.isSame(moment(), 'month')) {
            continue;
        }

        let current_rates = getLastMothRates(this.rates, month);
        let currentBalance = 0;
        for (let sourceId in this.sources) {
            let source = this.sources[sourceId];
            if (!source.months.hasOwnProperty(month)) {
                continue;
            }
            currentBalance += convertCurrency(source['currency'], this.currency, source.months[month], current_rates);
        }
        const currentIncome = incomeByMonth[month] ?? 0;

        let currentCosts = 0;
        if (prevBalance !== undefined) {
            currentCosts = currentIncome - (currentBalance - prevBalance);
        }

        prevBalance = currentBalance;

        costsData.push(
            [month_time.format("MMM YYYY"), currentCosts]
        );
    }

    return costsData;
}

BalanceModel.prototype.getBalanceByYearsChartData = function () {
    let chartData = [["Year", "Balance"]];

    let yearMonths = {};
    for (let month of this.months) {
        let month_time = moment(month, "MMYYYY");
        let year = month_time.year();

        if (!yearMonths[year]) {
            yearMonths[year] = [];
        }
        yearMonths[year].push(month);
    }

    let years = Object.keys(yearMonths).sort();

    for (let year of years) {
        let targetMonth = null;

        for (let month of yearMonths[year].slice().reverse()) {
            let hasData = false;
            for (let sourceId in this.sources) {
                if (this.sources[sourceId].months.hasOwnProperty(month)) {
                    hasData = true;
                    break;
                }
            }

            if (hasData) {
                targetMonth = month;
                break;
            }
        }

        if (targetMonth) {
            let yearBalance = 0;
            let current_rates = getLastMothRates(this.rates, targetMonth);

            for (let sourceId in this.sources) {
                let source = this.sources[sourceId];
                if (source.months.hasOwnProperty(targetMonth)) {
                    yearBalance += convertCurrency(source['currency'], this.currency, source.months[targetMonth], current_rates);
                }
            }

            let month_time = moment(targetMonth, "MMYYYY");
            let label = month_time.format("MMM YYYY");
            chartData.push([label, yearBalance]);
        }
    }

    return chartData;
}

export {
    BalanceModel,
    getMonthsArray,
    convertSourceData,
}
