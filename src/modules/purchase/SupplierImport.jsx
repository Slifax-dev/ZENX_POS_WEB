import { chooseFile as pickFile,downloadTemplateFile } from '../browser'
import { useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, Text, TouchableOpacity, View } from '../native';



import { Icon } from '../browser'


import { PURCHASE, usePurchaseApi } from './api';
import { Btn, C, styles, Table, toastError, toastOk } from './ui';

const TEMPLATE_NAME = 'supplier_import_template.xlsx';

const PREVIEW_COLUMNS = [
  ['code', 'Code', 1], ['name', 'Supplier Name', 1.8], ['mobile', 'Mobile', 1.1], ['state', 'State', 1.2], ['gstRegistration', 'GST', 1.1],
  ['gstin', 'GST No', 1.5], ['creditDays', 'Credit days', 0.8], ['openingBalance', 'Opening', 0.9], ['visitDay', 'Visit day', 0.9],
];

// Download the Excel template, upload the filled file, check every row on screen, then import.
export default function SupplierImport({ visible, onClose, onImported }) {
  const api = usePurchaseApi();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [busy, setBusy] = useState('');
  useEffect(() => { if (visible) { setFile(null); setPreview(null); setOnlyErrors(false); setBusy(''); } }, [visible]);

  const downloadTemplate = async () => {
    setBusy('template');
    try {
      await downloadTemplateFile(PURCHASE.supplierImportTemplate,TEMPLATE_NAME)
    } catch (error) { toastError('Template', error, error?.message || 'Could not download the template.'); }
    finally { setBusy(''); }
  };

  const chooseFile = async () => {
    try {
      const picked=await pickFile('.csv,.xlsx'); if(!picked)return;
      const name = picked.name || 'suppliers.xlsx';
      setFile({ name }); setPreview(null); setBusy('check');
      const form = new FormData();
      form.append('file',picked);
      const response = await api.post(PURCHASE.supplierImportPreview, form);
      setPreview(response?.data);
      setOnlyErrors(false);
    } catch (error) {
      
      toastError('Import', error, error?.message || 'Could not read the file.');
    } finally { setBusy(''); }
  };

  const runImport = async () => {
    const ready = preview.rows.filter(row => !row.errors.length);
    setBusy('import');
    try {
      const response = await api.post(PURCHASE.supplierImport, { rows: ready.map(row => ({ row: row.row, values: row.values })) });
      toastOk('Suppliers imported', `${response?.data?.imported ?? ready.length} supplier(s) added.`);
      onImported();
    } catch (error) { toastError('Import', error, 'Could not import the suppliers.'); }
    finally { setBusy(''); }
  };
  const confirmImport = () => {
    if (!preview?.ready) return;
    if (!preview.withErrors) { runImport(); return; }
    Alert.alert('Import suppliers', `${preview.ready} row(s) are ready. ${preview.withErrors} row(s) have errors and will be skipped. Fix them in the file and upload again later.`, [{ text: 'Go back', style: 'cancel' }, { text: `Import ${preview.ready}`, onPress: runImport }]);
  };

  const rows = preview ? (onlyErrors ? preview.rows.filter(row => row.errors.length) : preview.rows) : [];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { width: 1180, maxHeight: '94%' }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Import suppliers from Excel</Text>
            <TouchableOpacity onPress={onClose}><Icon name="close" size={22} color={C.muted} /></TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'stretch', marginBottom: 12 }}>
            <Step number="1" title="Download the template" text="Excel file with dropdowns for State, GST registration and Day of Visit.">
              <Btn small kind="secondary" label="Download template" icon="microsoft-excel" busy={busy === 'template'} disabled={!!busy} onPress={downloadTemplate} />
            </Step>
            <Step number="2" title="Fill it and upload" text={file ? `File: ${file.name}` : 'One supplier per row. Save as .xlsx (or .csv).'}>
              <Btn small label={file ? 'Choose another file' : 'Choose filled file'} icon="file-upload-outline" busy={busy === 'check'} disabled={!!busy} onPress={chooseFile} />
            </Step>
            <Step number="3" title="Check and import" text={preview ? `${preview.ready} ready · ${preview.withErrors} with errors` : 'Every row is checked before anything is saved.'}>
              <Btn small kind="success" label={preview?.ready ? `Import ${preview.ready} supplier${preview.ready === 1 ? '' : 's'}` : 'Import'} icon="check" busy={busy === 'import'} disabled={!preview?.ready || !!busy} onPress={confirmImport} />
            </Step>
          </View>
          {preview ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Summary color='var(--module-success)' background='var(--module-field)' icon="check-circle" text={`${preview.ready} ready to import`} />
                {preview.withErrors ? <Summary color='var(--module-danger)' background='var(--module-field)' icon="alert-circle" text={`${preview.withErrors} with errors (skipped)`} /> : null}
                <View style={{ flex: 1 }} />
                {preview.withErrors ? <Btn small kind="secondary" label={onlyErrors ? 'Show all rows' : 'Show only errors'} icon="filter-variant" onPress={() => setOnlyErrors(value => !value)} /> : null}
              </View>
              <ScrollView style={{ maxHeight: 460 }}>
                <Table rows={rows} keyOf={row => String(row.row)} empty="No rows."
                  columns={[
                    { key: 'row', title: 'Row', width: 40, keep: true, render: row => <Text style={styles.cellStrong}>{row.row}</Text> },
                    ...PREVIEW_COLUMNS.map(([key, title, flex]) => ({ key, title, flex, minWidth: key === 'name' ? 140 : 80, keep: key === 'name', render: row => <Text style={styles.cell} numberOfLines={2}>{row.values[key] || '—'}</Text> })),
                    { key: 'result', title: 'Result', flex: 2.4, minWidth: 180, keep: true, render: row => (row.errors.length
                      ? <View>{row.errors.map(message => <Text key={message} style={[styles.cell, { color: C.danger }]}>• {message}</Text>)}</View>
                      : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="check-circle" size={16} color={C.success} /><Text style={[styles.cell, { color: C.success }]}>Ready</Text></View>) },
                  ]} />
              </ScrollView>
            </>
          ) : busy === 'check' ? <Text style={styles.empty}>Checking the file…</Text> : null}
        </View>
      </View>
    </Modal>
  );
}

function Step({ number, title, text, children }) {
  return (
    <View style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'var(--blue)', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 12, fontWeight: '700' }}>{number}</Text></View>
        <Text style={styles.cellStrong}>{title}</Text>
      </View>
      <Text style={styles.hint}>{text}</Text>
      <View style={{ alignItems: 'flex-start' }}>{children}</View>
    </View>
  );
}

function Summary({ color, background, icon, text }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: background, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Icon name={icon} size={16} color={color} /><Text style={{ color, fontSize: 13, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

