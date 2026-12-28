import { businessToday } from '../../utils/serverClock';
import { useEffect, useState, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, Alert } from '../native';
import { useSelector } from 'react-redux';
import Pagination from '../components/Pagination';
import { Fonts, HelperModule, exportToCSV, exportToPDF } from '../browser';
import ApiServices from '../../api/apiServices';
import { CUSTOM_PERIOD, periodOf, periodOptions, periods } from '../utils/periods';
import { Btn, C, DateField, Select, styles as ui, Table } from '../purchase/ui';

const COLUMNS = [
    { key: 'sno', title: 'S.No', flex: 0.4, minWidth: 48, keep: true },
    { key: 'date', title: 'Audit Date', flex: 1.2, minWidth: 130, keep: true },
    { key: 'type', title: 'Audit Type', flex: 1, minWidth: 100, priority: 1 },
    { key: 'user', title: 'User', flex: 1, minWidth: 100, priority: 2 },
    { key: 'particulars', title: 'Particulars', flex: 3, minWidth: 200, keep: true },
].map(column => ({ ...column, render: row => <Text style={[ui.cell, styles.cell]}>{row[column.key]}</Text> }));

// ==================================================
// TIME OPTIONS
// ==================================================

const build12HourOptions = () => {
    const options = [];

    for (let hour = 0; hour < 24; hour++) {
        const period = hour < 12 ? 'AM' : 'PM';

        let h12 = hour % 12;

        if (h12 === 0) {
            h12 = 12;
        }

        const paddedHour = String(h12).padStart(2, '0');

        const label = `${paddedHour}:00 ${period}`;

        options.push({
            label,
            value: label,
        });
    }

    return options;
};

const TIME_OPTIONS_12H = build12HourOptions();

const DEFAULT_FROM_TIME = '12:00 AM';
const DEFAULT_TO_TIME = '11:00 PM';

const ALL_USERS_VALUE = '__ALL__';


// ==================================================
// SCREEN
// ==================================================

const AuditLogScreen = () => {
    const today = businessToday();

    const todayStr = `${String(today.getDate()).padStart(2, '0')}-${String(
        today.getMonth() + 1
    ).padStart(2, '0')}-${today.getFullYear()}`;

    const { postMethod } = HelperModule();
    const authUser = useSelector(state => state.auth.user);

    // ==================================================
    // FILTER STATES
    // ==================================================

    const [fromDate, setFromDate] = useState(todayStr);
    const [toDate, setToDate] = useState(todayStr);

    const [fromTime, setFromTime] = useState(DEFAULT_FROM_TIME);
    const [toTime, setToTime] = useState(DEFAULT_TO_TIME);

    const [userId, setUserId] = useState(ALL_USERS_VALUE);






    // ==================================================
    // AUDIT DATA
    // ==================================================

    const [auditData, setAuditData] = useState([]);

    const [auditPage, setAuditPage] = useState(1);

    const [auditLastPage, setAuditLastPage] =
        useState(1);

    const [loadingAudit, setLoadingAudit] =
        useState(false);

    // ==================================================
    // USERS
    // ==================================================

    const [userList, setUserList] = useState([]);

    const [, setUserPage] = useState(1);

    const [userLastPage, setUserLastPage] =
        useState(1);

    const [loadingUsers, setLoadingUsers] =
        useState(false);

    // ==================================================
    // EXPORT STATES
    // ==================================================

    const [exporting, setExporting] =
        useState(false);

    const [exportProgress, setExportProgress] =
        useState('');


    // ==================================================
    // REFS
    // ==================================================

    const loadingAuditRef =
        useRef(false);

    const loadingUsersRef =
        useRef(false);

    const auditLastPageRef =
        useRef(1);

    const userLastPageRef =
        useRef(1);

    // ==================================================
    // SYNC REFS
    // ==================================================

    useEffect(() => {
        loadingAuditRef.current = loadingAudit;
    }, [loadingAudit]);

    useEffect(() => {
        loadingUsersRef.current = loadingUsers;
    }, [loadingUsers]);

    useEffect(() => {
        auditLastPageRef.current = auditLastPage;
    }, [auditLastPage]);

    useEffect(() => {
        userLastPageRef.current = userLastPage;
    }, [userLastPage]);

    // ==================================================
    // USER DROPDOWN OPTIONS
    // ==================================================

    const userOptions = useMemo(() => {
        const allOption = {
            label: 'Select All',
            value: ALL_USERS_VALUE,
        };

        const mapped = userList.map(user => ({
            label: `${user.name}`,
            value: String(user.id),
        }));

        return [allOption, ...mapped];
    }, [userList]);

    // ==================================================
    // DATE HELPERS
    // ==================================================

    const formatDate = date => {
        const day = String(date.getDate()).padStart(2, '0');

        const month = String(
            date.getMonth() + 1
        ).padStart(2, '0');

        const year = date.getFullYear();

        return `${day}-${month}-${year}`;
    };

    const convertStringToDate = dateString => {
        if (!dateString) {
            return businessToday();
        }

        const [day, month, year] =
            dateString.split('-');

        return new Date(
            year,
            month - 1,
            day
        );
    };

    // ==================================================
    // TIME HELPER
    // ==================================================

    const timeToMinutes = timeString => {
        if (!timeString) {
            return null;
        }

        const [time, period] =
            timeString.split(' ');

        const [hourString, minuteString] =
            time.split(':');

        let hour = Number(hourString);

        const minute = Number(minuteString);

        if (period === 'AM') {
            if (hour === 12) {
                hour = 0;
            }
        } else if (period === 'PM') {
            if (hour !== 12) {
                hour += 12;
            }
        }

        return hour * 60 + minute;
    };

    // ==================================================
    // FORMAT REPORT ROW
    // ==================================================

    const formatReportRow = (item, sno) => ({
        sno,

        date: item.createdAt || '-',

        type: item.type || '-',

        user: item.userName
            ? `${item.userName}`
            : item.userId
                ? String(item.userId)
                : '-',

        module: item.module || '-',

        particulars:
            item.description || '-',

        id: item.id,

        userId: item.userId,
    });

    // ==================================================
    // GET USERS
    // ==================================================

    const getUsers = async (
        pageNumber = 1,
        force = false
    ) => {
        if (
            !force &&
            loadingUsersRef.current
        ) {
            return;
        }

        if (
            pageNumber >
            userLastPageRef.current
        ) {
            return;
        }

        try {
            setLoadingUsers(true);

            const payload = {
                searchStr: '',
                status: '',
                page: pageNumber,
            };


            const response =
                await postMethod(
                    ApiServices.zenxposGetUsers,
                    payload
                );


            if (response?.success) {
                const users =
                    response?.data?.users || [];

                const pagination =
                    response?.data?.pagination || {};

                setUserList(prev =>
                    pageNumber === 1
                        ? users
                        : [...prev, ...users]
                );

                setUserPage(pageNumber);

                const lastUserPage = pagination.lastPage || pageNumber;
                setUserLastPage(lastUserPage);
                userLastPageRef.current = lastUserPage;

                // The dropdown searches what is loaded, so load every page of users.
                if (pageNumber < lastUserPage) getUsers(pageNumber + 1, true);
            }
        } catch (error) {
            console.log(
                'GET USERS ERROR =====>',
                error?.message || error
            );
        } finally {
            setLoadingUsers(false);
        }
    };

    // ==================================================
    // GET AUDIT REPORTS (SERVER-SIDE PAGINATED)
    // ==================================================

    const getAuditReports = async (
        pageNumber = 1,
        overrides = {},
        force = false
    ) => {
        if (
            !force &&
            loadingAuditRef.current
        ) {
            return;
        }

        if (
            pageNumber > 1 &&
            pageNumber >
            auditLastPageRef.current
        ) {
            return;
        }

        try {
            setLoadingAudit(true);

            const resolvedUserId =
                overrides.userId !== undefined
                    ? overrides.userId
                    : userId &&
                        userId !== ALL_USERS_VALUE
                        ? String(userId)
                        : '';

            const payload = {
                userId: resolvedUserId,

                fromDate:
                    overrides.fromDate !== undefined
                        ? overrides.fromDate
                        : fromDate,

                toDate:
                    overrides.toDate !== undefined
                        ? overrides.toDate
                        : toDate,

                fromTime:
                    overrides.fromTime !== undefined
                        ? overrides.fromTime
                        : fromTime,

                toTime:
                    overrides.toTime !== undefined
                        ? overrides.toTime
                        : toTime,

                page: pageNumber,
            };


            const response =
                await postMethod(
                    ApiServices.zenxposgetAuditReports,
                    payload
                );


            if (response?.success) {
                const reports =
                    response?.data?.auditReports ||
                    [];

                const pagination =
                    response?.data?.pagination ||
                    {};

                const perPage =
                    pagination.perPage || 10;

                const currentPageFromApi =
                    pagination.currentPage ||
                    pageNumber;

                const formattedReports =
                    reports.map(
                        (item, index) => {
                            const sno =
                                (currentPageFromApi - 1) *
                                perPage +
                                index +
                                1;

                            return formatReportRow(
                                item,
                                sno
                            );
                        }
                    );

                // ✅ REPLACE data (server-side pagination)
                setAuditData(formattedReports);

                setAuditPage(
                    currentPageFromApi
                );

                setAuditLastPage(
                    pagination.lastPage ||
                    currentPageFromApi
                );
            } else {
                setAuditData([]);

                setAuditPage(1);

                setAuditLastPage(1);
            }
        } catch (error) {
            console.log(
                'AUDIT REPORT ERROR =====>',
                error?.message || error
            );

            setAuditData([]);
        } finally {
            setLoadingAudit(false);
        }
    };

    // ==================================================
    // VALIDATION
    // ==================================================

    const validateFilters = () => {
        if (!fromDate) {
            return 'Please select From Date';
        }

        if (!toDate) {
            return 'Please select To Date';
        }

        const fromDateObj =
            convertStringToDate(fromDate);

        const toDateObj =
            convertStringToDate(toDate);

        if (
            isNaN(fromDateObj.getTime()) ||
            isNaN(toDateObj.getTime())
        ) {
            return 'Invalid date selected';
        }

        if (toDateObj < fromDateObj) {
            return 'To Date cannot be earlier than From Date';
        }

        if (!fromTime) {
            return 'Please select From Time';
        }

        if (!toTime) {
            return 'Please select To Time';
        }

        if (fromDate === toDate) {
            const fromMinutes =
                timeToMinutes(fromTime);

            const toMinutes =
                timeToMinutes(toTime);

            if (
                fromMinutes === null ||
                toMinutes === null
            ) {
                return 'Please select valid From Time and To Time';
            }

            if (toMinutes <= fromMinutes) {
                return 'To Time must be greater than From Time';
            }
        }

        return null;
    };

    // ==================================================
    // SEARCH
    // ==================================================

    const handleSearch = () => {
        if (exporting) {
            return;
        }

        const validationError =
            validateFilters();

        if (validationError) {
            Alert.alert(
                'Validation',
                validationError
            );
            return;
        }

        setAuditPage(1);
        setAuditLastPage(1);

        auditLastPageRef.current = 1;

        getAuditReports(
            1,
            {
                userId:
                    userId &&
                        userId !== ALL_USERS_VALUE
                        ? String(userId)
                        : '',

                fromDate,

                toDate,

                fromTime,

                toTime,
            },
            true
        );
    };

    // ==================================================
    // CLEAR
    // ==================================================

    const handleClear = () => {
        if (exporting) {
            return;
        }

        const now = businessToday();

        const todayClear =
            formatDate(now);

        setFromDate(todayClear);

        setToDate(todayClear);

        setFromTime(DEFAULT_FROM_TIME);

        setToTime(DEFAULT_TO_TIME);

        setUserId(ALL_USERS_VALUE);

        setAuditPage(1);

        setAuditLastPage(1);

        auditLastPageRef.current = 1;

        getAuditReports(
            1,
            {
                userId: '',

                fromDate: todayClear,

                toDate: todayClear,

                fromTime:
                    DEFAULT_FROM_TIME,

                toTime:
                    DEFAULT_TO_TIME,
            },
            true
        );
    };

    // ==================================================
    // PAGINATION — PAGE CHANGE (SERVER-SIDE)
    // ==================================================

    const handlePageChange = (page) => {
        if (exporting) return;
        if (loadingAuditRef.current) return;
        if (page === auditPage) return;

        getAuditReports(page, {}, true);
    };

    // ==================================================
    // EXPORT
    // ==================================================

    const buildFilterPayload = () => ({
        userId:
            userId &&
                userId !== ALL_USERS_VALUE
                ? String(userId)
                : '',

        fromDate,

        toDate,

        fromTime,

        toTime,
    });

    // ==================================================
    // FETCH ALL EXPORT PAGES
    // ==================================================

    const fetchAllPages = async (
        filters = buildFilterPayload()
    ) => {
        const firstRes =
            await postMethod(
                ApiServices.zenxposgetAuditReports,
                {
                    ...filters,
                    page: 1,
                }
            );

        if (!firstRes?.success) {
            return {
                rows: [],
                total: 0,
            };
        }

        const firstReports =
            firstRes?.data?.auditReports ||
            [];

        const pagination =
            firstRes?.data?.pagination ||
            {};

        const lastPage =
            pagination.lastPage || 1;

        const perPage =
            pagination.perPage ||
            firstReports.length ||
            10;

        const all =
            firstReports.map(
                (item, index) =>
                    formatReportRow(
                        item,
                        index + 1
                    )
            );

        for (
            let p = 2;
            p <= lastPage;
            p++
        ) {
            try {
                setExportProgress(
                    `Fetching page ${p} of ${lastPage}...`
                );

                const res =
                    await postMethod(
                        ApiServices.zenxposgetAuditReports,
                        {
                            ...filters,
                            page: p,
                        }
                    );

                if (res?.success) {
                    const reports =
                        res?.data?.auditReports ||
                        [];

                    const startSno =
                        (p - 1) *
                        perPage +
                        1;

                    reports.forEach(
                        (item, idx) => {
                            all.push(
                                formatReportRow(
                                    item,
                                    startSno +
                                    idx
                                )
                            );
                        }
                    );
                }
            } catch (err) {
                console.log(
                    `EXPORT page ${p} error:`,
                    err?.message || err
                );
            }
        }

        return {
            rows: all,
            total: lastPage,
        };
    };

    // ==================================================
    // EXPORT HEADERS
    // ==================================================

    const EXPORT_HEADERS = [
        'S.No',
        'Audit Date',
        'Audit Type',
        'User ID',
        'Particulars',
    ];

    // ==================================================
    // EXPORT DATA
    // ==================================================

    const buildExportData = list =>
        list.map(item => ({
            'S.No': item.sno,

            'Audit Date': item.date,

            'Audit Type': item.type,

            'User ID': item.user,

            Particulars:
                item.particulars,
        }));

    // ==================================================
    // RUN EXPORT
    // ==================================================

    const runExport = async type => {
        if (exporting) {
            return;
        }

        const exportFilters =
            buildFilterPayload();

        const validationError =
            validateFilters();

        if (validationError) {
            Alert.alert(
                'Validation',
                validationError
            );

            return;
        }

        try {
            setExporting(true);

            setExportProgress(
                'Preparing export...'
            );

            const {
                rows: allRows,
            } = await fetchAllPages(
                exportFilters
            );

            if (!allRows.length) {
                Alert.alert(
                    'No Data',
                    'No records found for this search. Try different filters.'
                );

                return;
            }

            const rows =
                buildExportData(allRows);

            const fileName =
                `audit_log_${Date.now()}`;

            setExportProgress(
                type === 'csv'
                    ? 'Generating CSV...'
                    : 'Generating PDF...'
            );

            if (type === 'csv') {
                await exportToCSV(
                    rows,
                    EXPORT_HEADERS,
                    fileName,
                    authUser?.businessName,
                    'Audit Log Report'
                );
            } else {
                await exportToPDF(
                    rows,
                    EXPORT_HEADERS,
                    fileName,
                    'Audit Log Report',
                    authUser?.businessName
                );
            }
        } catch (err) {
            console.log(
                'EXPORT ERROR =====>',
                err?.message || err
            );

            Alert.alert(
                'Export Failed',
                err?.message ||
                'Something went wrong'
            );
        } finally {
            setExportProgress('');

            setExporting(false);
        }
    };


    // ==================================================
    // INITIAL LOAD
    // ==================================================

    useEffect(() => {
        getUsers(1);

        getAuditReports(1);

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ==================================================
    // PERIOD
    // ==================================================

    // True once the user asks to pick the dates themselves.
    const [customDates, setCustomDates] = useState(false);
    const period = customDates ? CUSTOM_PERIOD : periodOf(fromDate, toDate);

    const choosePeriod = value => {
        const range = periods().find(item => item.label === value);
        setCustomDates(!range);
        if (range) {
            setFromDate(range.fromDate);
            setToDate(range.toDate);
        }
    };

    const changeFromDate = value => {
        setFromDate(value);
        if (convertStringToDate(toDate) < convertStringToDate(value)) setToDate(value);
    };

    const clearAll = () => {
        setCustomDates(false);
        handleClear();
    };

    // ==================================================
    // RENDER
    // ==================================================

    return (
        <View style={styles.page}>
            <View>
                <Text style={styles.title}>Audit Log Report</Text>
                <Text style={ui.hint}>Who did what, and when. Choose the filters and press Search.</Text>
            </View>

            <View style={styles.bar}>
                <Select label="Period" value={period} disabled={exporting} options={periodOptions()} onChange={choosePeriod} style={styles.filter} />
                {period === CUSTOM_PERIOD ? <DateField inline label="From date" value={fromDate} disabled={exporting} onChange={changeFromDate} style={styles.filter} /> : null}
                {period === CUSTOM_PERIOD ? <DateField inline label="To date" value={toDate} disabled={exporting} onChange={setToDate} style={styles.filter} /> : null}
                <Select label="From time" value={fromTime} disabled={exporting} options={TIME_OPTIONS_12H} onChange={setFromTime} style={styles.time} />
                <Select label="To time" value={toTime} disabled={exporting} options={TIME_OPTIONS_12H} onChange={setToTime} style={styles.time} />
                <Select label="User" value={userId} disabled={exporting} loading={loadingUsers} options={userOptions.map(option => (option.value === ALL_USERS_VALUE ? { ...option, label: 'All users' } : option))} onChange={setUserId} style={styles.filter} />
                <Btn label="Search" icon="magnify" busy={loadingAudit} disabled={exporting} onPress={handleSearch} />
                <Btn label="Clear" kind="secondary" disabled={exporting} onPress={clearAll} />
                <View style={styles.exports}>
                    <Btn label="Excel" icon="microsoft-excel" kind="secondary" disabled={exporting || !auditData.length} onPress={() => runExport('csv')} />
                    <Btn label="PDF" icon="file-pdf-box" kind="secondary" disabled={exporting || !auditData.length} onPress={() => runExport('pdf')} />
                </View>
            </View>

            {exportProgress ? <Text style={ui.hint}>{exportProgress}</Text> : null}

            <View style={{ flex: 1, minHeight: 0 }}>
                <Table scrollRows fixedSummary rows={auditData} columns={COLUMNS} loading={loadingAudit}
                    keyOf={(row, index) => String(row.id || index)}
                    empty="No audit log found. Try another period or user, then press Search." />
            </View>

            <Pagination currentPage={auditPage} lastPage={auditLastPage} onPageChange={handlePageChange} />
        </View>
    );
};

export default AuditLogScreen;

const styles = StyleSheet.create({
    cell: { paddingVertical: 7, lineHeight: 20 },
    page: { flex: 1, minHeight: 0, padding: 18, gap: 10 },
    title: { fontFamily: Fonts.FigtreeBold, fontSize: 18, color: C.text },
    bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 },
    filter: { flexBasis: 170, marginBottom: 0 },
    time: { flexBasis: 120, marginBottom: 0 },
    exports: { flexDirection: 'row', gap: 10, marginLeft: 'auto' },
});
