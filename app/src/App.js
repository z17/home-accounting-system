import React, {useState, useEffect, useRef} from 'react';
import './App.css';
import Navigation from './components/Navigation'
import Income from './components/Income'
import Balance from './components/Balance'
import Settings from './components/Settings'
import ExchangeRates from './components/ExchangeRates'
import strings from "./models/lang";
const electron = window.require('electron');
const ipcRenderer = electron.ipcRenderer;

function App() {
    const [activeWindow, setActiveWindow] = useState(null);
    const ratesButton = useRef(null);
    const [active_tab, setActiveTab] = useState('income');
    const [isReady, setReady] = useState(false);
    const [defaultCurrency, setDefaultCurrency] = useState('');
    const [currencyRates, setCurrencyRates] = useState({});
    const [version, setVersion] = useState("");

    useEffect(() => {
        ipcRenderer.send('app-ready');

        ipcRenderer.on('init_data', function (event, data) {
            let [settings, rates, version] = data;

            if (settings.language) {
                strings.setLanguage(settings.language);
            }
            if(settings.defaultCurrency) {
                setDefaultCurrency(settings.defaultCurrency);
            } else {
                setActiveWindow('settings');
            }
            document.title = strings.title;
            setCurrencyRates(rates);
            setVersion(version);

            setReady(true);
        });

        return () => {
            ipcRenderer.removeAllListeners('current_language');
        };
    }, []);

    const settingsToggle = () => {
        setActiveWindow(window => window === 'settings' ? null : 'settings');
    };

    const ratesToggle = () => {
        setActiveWindow(window => window === 'rates' ? null : 'rates');
    };

    const closeRates = () => {
        setActiveWindow(null);
        ratesButton.current.focus();
    };

    const onTabSelect = (tab) => {
        setActiveTab(tab)
    };

    if (!isReady) {
        return  <div className="wrapper"><div>Loading..</div></div>
    }

    return (
        <div className="wrapper">
            <Navigation onSettingsClick={settingsToggle} onTabSelect={onTabSelect} activeTab={active_tab}
                        onRatesClick={ratesToggle} ratesOpen={activeWindow === 'rates'} ratesButton={ratesButton}/>
            <Settings active={activeWindow === 'settings'} settingsToggle={settingsToggle}
                      defaultCurrency={defaultCurrency} setDefaultCurrency={setDefaultCurrency} appVersion={version}/>
            {activeWindow === 'rates' && <ExchangeRates currencyRates={currencyRates} onClose={closeRates}/>}

            <div className="content">
                <Income active={active_tab === 'income'} defaultCurrency={defaultCurrency} currencyRates={currencyRates} />
                <Balance active={active_tab === 'balance'} defaultCurrency={defaultCurrency} currencyRates={currencyRates} />
            </div>
        </div>
    );
}

export default App;
