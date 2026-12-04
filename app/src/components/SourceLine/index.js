import React, {useState} from 'react';
import SourceMonthValue from '../SourceMonthValue';
import strings from '../../models/lang';
import {Currencies, getCurrencySymbol} from '../../models/Currency';
import './SourceLine.css';

const electron = window.require('electron');
const ipcRenderer = electron.ipcRenderer;

const SourceLine = ({source, months, onArchiveChange}) => {
    const {id, name, currency, archived} = source;
    const [editMode, setEditMode] = useState(false);
    const [sourceName, setSourceName] = useState(name || 'default');
    const [archivePending, setArchivePending] = useState(false);
    const [archiveError, setArchiveError] = useState(false);

    const onRenameClick = () => {
        if (editMode) {
            ipcRenderer.send('rename-balance-source', id, sourceName);
        }
        setEditMode(!editMode);
    };

    const onArchiveClick = async () => {
        setArchivePending(true);
        setArchiveError(false);
        try {
            const saved = await onArchiveChange(id, !archived);
            setArchiveError(!saved);
        } catch {
            setArchiveError(true);
        } finally {
            setArchivePending(false);
        }
    };

    const lastMonth = months[months.length - 1];
    const archiveLabel = archived ? strings.balance_source_restore : strings.balance_source_archive;
    const currencySymbol = Object.hasOwn(Currencies, currency) ? getCurrencySymbol(currency) : currency;

    return <tr className="source-line">
        <th className="source-name" scope="row">
            {editMode ? <div className="source-editor">
                <input type="text" className="source-edit-input" value={sourceName}
                       aria-label={strings.balance_source_rename} autoFocus
                       onChange={event => setSourceName(event.target.value)}/>
                <button type="button" className="source-icon source-icon-save"
                        title={strings.save} aria-label={strings.save} onClick={onRenameClick}/>
            </div> : <>
                <div className="source-heading">
                    <span className="source-label" title={sourceName}>{sourceName}</span>
                    {currencySymbol && <span className="source-currency" role="img" aria-label={currency}
                                             title={currency}>{currencySymbol}</span>}
                    {archived && <span className="source-archive-badge">{strings.balance_source_archived}</span>}
                    <div className="source-actions">
                        <button type="button" className="source-icon source-icon-rename"
                                title={strings.balance_source_rename} aria-label={strings.balance_source_rename}
                                onClick={onRenameClick}/>
                        <button type="button" className={`source-icon ${archived ? 'source-icon-restore' : 'source-icon-archive'}`}
                                title={archiveLabel} aria-label={archiveLabel}
                                disabled={archivePending} onClick={onArchiveClick}/>
                    </div>
                </div>
                {archiveError && <div className="source-archive-error" role="alert">{strings.balance_source_archive_error}</div>}
            </>}
        </th>
        {months.map(month => {
            const hasValue = Object.prototype.hasOwnProperty.call(source.months, month);
            if (archived && !hasValue) {
                return <td className="source-month-value source-month-unavailable" key={month}>—</td>;
            }
            return <SourceMonthValue key={month} month={month} sourceValue={hasValue ? source.months[month] : 0}
                                     sourceId={id} isEditMode={!hasValue && lastMonth === month}/>;
        })}
    </tr>;
};

export default SourceLine;
