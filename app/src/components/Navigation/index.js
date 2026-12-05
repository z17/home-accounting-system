import React from 'react';
import './Navigation.css'
import strings from "../../models/lang";

const Navigation = ({onSettingsClick, onTabSelect, activeTab, onRatesClick, ratesOpen, ratesButton}) => {
    const onIncomeSelect = () => {
        onTabSelect('income')
    };
    const onBalanceSelect = () => {
        onTabSelect('balance')
    };
    return <div className="buttons">
        <div className="tabs">
            <div className={`tab js-tab ${activeTab === 'income' ? 'active' : ''}`} data-name="income" onClick={onIncomeSelect}>{strings.income}</div>
            <div className={`tab js-tab ${activeTab === 'balance' ? 'active' : ''}`} data-name="balance" onClick={onBalanceSelect}>{strings.balance}</div>
        </div>
        <button type="button" className={`settings-button ${ratesOpen ? 'active' : ''}`}
                ref={ratesButton} aria-haspopup="dialog" aria-expanded={ratesOpen} onClick={onRatesClick}>
            {strings.exchangeRates}
        </button>
        <div className="settings-button js-settings-button" onClick={onSettingsClick}>{strings.settings}</div>
    </div>
};


export default Navigation;
