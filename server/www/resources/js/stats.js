const statsPanels = [];
for (const panel of document.querySelectorAll('[data-stats]')) {
    const status = panel.querySelector('.stats-status');
    try {
        const json = panel.querySelector('[data-stats-rows]')?.textContent.trim();
        const rows = JSON.parse(json || 'null');
        if (!Array.isArray(rows)) {
            status.textContent = 'Данные графика не загрузились. Обновите страницу.';
        } else if (rows.length === 0) {
            status.textContent = 'Данных о запусках пока нет.';
        } else {
            statsPanels.push({panel, rows});
        }
    } catch (error) {
        if (!(error instanceof SyntaxError)) {
            throw error;
        }
        status.textContent = 'Данные графика не загрузились. Обновите страницу.';
    }
}

if (statsPanels.length) {
    if (window.google?.charts) {
        google.charts.load('current', {packages: ['corechart'], language: 'ru'})
            .then(() => statsPanels.forEach(initStatsChart), showStatsError);
    } else {
        showStatsError();
    }
}

function showStatsError() {
    for (const {panel} of statsPanels) {
        panel.querySelector('.stats-status').textContent = 'Не удалось загрузить график. Обновите страницу.';
    }
}

function initStatsChart({panel, rows}) {
    const monthly = panel.dataset.stats === 'month';
    const element = panel.querySelector('.stats-chart');
    const picker = panel.querySelector('select');
    const formatter = new Intl.DateTimeFormat('ru-RU', {
        day: monthly ? undefined : 'numeric',
        month: 'short',
        year: 'numeric'
    });
    const chartRows = rows.map(([isoDate, launches, uniqueIps]) => {
        const [year, month, day] = isoDate.split('-').map(Number);
        return [formatter.format(new Date(year, month - 1, day)), launches, uniqueIps];
    });
    const chart = monthly
        ? new google.visualization.ColumnChart(element)
        : new google.visualization.LineChart(element);

    function draw() {
        const limit = Number(picker.value);
        const visibleRows = limit ? chartRows.slice(-limit) : chartRows;
        const data = google.visualization.arrayToDataTable([
            ['Период', 'Все запуски', 'Уникальные IP'],
            ...visibleRows
        ]);
        const labelCount = Math.max(2, Math.floor(element.clientWidth / 100));
        chart.draw(data, {
            fontName: 'Arial',
            colors: ['#2256a4', '#087869'],
            legend: {position: 'top', alignment: 'start'},
            focusTarget: 'category',
            chartArea: {left: 56, right: 18, top: 52, bottom: 60},
            hAxis: {showTextEvery: Math.ceil(visibleRows.length / labelCount), slantedText: false},
            vAxis: {viewWindow: {min: 0}, format: '#,##0', gridlines: {multiple: 1}},
            series: monthly ? {} : {1: {lineDashStyle: [5, 3]}},
            pointSize: monthly || visibleRows.length > 90 ? 0 : 4
        });
    }

    panel.querySelector('.stats-status').hidden = true;
    element.hidden = false;
    picker.disabled = false;
    picker.addEventListener('change', draw);
    new ResizeObserver(draw).observe(element);
}
