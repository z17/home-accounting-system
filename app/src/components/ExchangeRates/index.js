import React from 'react';
import '../Settings/Settings.css';
import './ExchangeRates.css';
import strings from '../../models/lang';
import {BaseCurrency, Currencies} from '../../models/Currency';

const ExchangeRates = ({currencyRates, onClose}) => {
    const {latest, latestDate} = currencyRates;
    const locale = strings.getLanguage();
    const numberFormat = new Intl.NumberFormat(locale, {maximumFractionDigits: 2});
    const dateLabel = latestDate && new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC'})
        .format(new Date(latestDate));
    const quotedCurrencies = Object.values(Currencies)
        .filter(currency => currency !== BaseCurrency && Number(latest?.[currency]) > 0);

    const onKeyDown = (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
        }
    };

    return <section className="settings-window active exchange-rates-window" role="dialog"
                    aria-labelledby="exchange-rates-title" onKeyDown={onKeyDown}>
        <button type="button" className="settings-close-button" aria-label={strings.close}
                onClick={onClose} autoFocus>&#10006;</button>
        <h1 id="exchange-rates-title">{strings.exchangeRates}</h1>
        {dateLabel && quotedCurrencies.length > 0 ? <>
            <time dateTime={latestDate}>{dateLabel}</time>
            <ul>
                {quotedCurrencies.map(currency => (
                    <li key={currency}>1 {BaseCurrency} = {numberFormat.format(latest[currency] / 100)} {currency}</li>
                ))}
            </ul>
        </> : <p>{strings.exchangeRatesUnavailable}</p>}
    </section>
};

export default ExchangeRates;
