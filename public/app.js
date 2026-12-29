const MAX_LENGTH = 24000;

const EXAMPLE_TEXT = `
Команда обсудила запуск сайта.
Аня подготовит макет к пятнице.
Борис проверит форму регистрации.
`.trim();

const EXAMPLE_RESULT = {
    summary: 'Команда обсудила запуск сайта и распределила задачи.',
    tasks: [
        {
            title: 'Подготовить макет',
            owner: 'Аня',
            deadline: 'к пятнице',
            source: 'Аня подготовит макет к пятнице.'
        },
        {
            title: 'Проверить форму регистрации',
            owner: 'Борис',
            deadline: null,
            source: 'Борис проверит форму регистрации.'
        }
    ]
};


// Получение элементов HTML

const $ = id => document.getElementById(id);

const transcript = $('transcript');
const form = $('meeting-form');

let currentResult = null;
let isBusy = false;
let isExample = false;


// Управление состоянием интерфейса

function setState(state) {
    const states = ['empty', 'loading', 'error', 'success'];

    states.forEach(name => {
        $(name + '-state').hidden = name !== state;
    });

    $('result-body').setAttribute(
        'aria-busy',
        String(state === 'loading')
    );

    $('result-status').hidden = state !== 'success';
    $('result-status').textContent = isExample ? 'Пример' : 'Готово';
    $('result-status').classList.toggle('example', isExample);
}

function setBusy(value) {
    isBusy = value;

    $('analyze').disabled = value;
    $('insert-example').disabled = value;
    transcript.readOnly = value;

    $('button-label').textContent = value
        ? 'Создаём резюме…'
        : 'Создать резюме';

    $('button-icon').className = value
        ? 'spinner-small'
        : 'button-spark';

    $('button-icon').textContent = value ? '' : '✦';

    updateCounts();
}


// Счётчик символов

function updateCounts() {
    const length = transcript.value.length;

    $('counts').textContent =
        `${length.toLocaleString('ru-RU')} / 24 000 символов`;

    $('clear').disabled = isBusy || length === 0;
}


// Валидация формы

function clearInputError() {
    $('input-error').hidden = true;
    transcript.removeAttribute('aria-invalid');
}

function showInputError(message) {
    $('input-error').textContent = message;
    $('input-error').hidden = false;

    transcript.setAttribute('aria-invalid', 'true');
    transcript.focus();
}


// Создание HTML-элементов

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    element.className = className;

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}


// Отображение результатов

function renderResult(data, example = false) {
    currentResult = data;
    isExample = example;

    $('example-notice').hidden = !example;
    $('summary').textContent = data.summary;

    $('task-count').textContent = data.tasks.length;
    $('no-tasks').hidden = data.tasks.length !== 0;

    const taskList = $('task-list');

    taskList.replaceChildren();

    data.tasks.forEach((task, index) => {
        const item = createElement('li', 'task');

        const number = createElement(
            'span',
            'task-index',
            String(index + 1)
        );

        const main = createElement('div', 'task-main');

        const title = createElement(
            'p',
            'task-title',
            task.title
        );

        main.append(title);

        if (task.owner || task.deadline) {
            const metadata = createElement('div', 'task-meta');

            if (task.owner) {
                metadata.append(createElement(
                    'span',
                    'meta-chip',
                    `Ответственный: ${task.owner}`
                ));
            }

            if (task.deadline) {
                metadata.append(createElement(
                    'span',
                    'meta-chip',
                    `Срок: ${task.deadline}`
                ));
            }

            main.append(metadata);
        }

        if (task.source) {
            const details = createElement('details', 'task-source');

            details.append(
                createElement('summary', '', 'Фрагмент встречи'),
                createElement('blockquote', '', task.source)
            );

            main.append(details);
        }

        item.append(number, main);
        taskList.append(item);
    });

    setState('success');
}


// Отправка запроса на backend

async function submit() {
    if (isBusy) return;

    clearInputError();

    const text = transcript.value.trim();

    if (!text) {
        showInputError('Введите текст встречи.');
        return;
    }

    if (text.length > MAX_LENGTH) {
        showInputError('Максимальная длина — 24 000 символов.');
        return;
    }

    currentResult = null;
    isExample = false;

    setBusy(true);
    setState('loading');

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                transcript: text
            }),

            signal: AbortSignal.timeout(75000)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                typeof data.error === 'string'
                    ? data.error
                    : data.error?.message || 'Ошибка сервера'
            );
        }

        if (
            typeof data.summary !== 'string' ||
            !Array.isArray(data.tasks)
        ) {
            throw new Error('Некорректный ответ сервера');
        }

        renderResult(data);

    } catch (error) {
        $('result-error').textContent =
            error.name === 'TimeoutError'
                ? 'Превышено время ожидания. Повторите запрос.'
                : error.message;

        setState('error');

    } finally {
        setBusy(false);
    }
}


// Обработка изменения текста

function resetResult() {
    currentResult = null;
    isExample = false;

    clearInputError();
    updateCounts();
    setState('empty');
}


// Подключение кнопок и событий

form.addEventListener('submit', event => {
    event.preventDefault();
    submit();
});

transcript.addEventListener('input', resetResult);

$('retry').addEventListener('click', submit);

$('clear').addEventListener('click', () => {
    transcript.value = '';
    resetResult();
    transcript.focus();
});

$('insert-example').addEventListener('click', () => {
    transcript.value = EXAMPLE_TEXT;
    resetResult();
});

$('show-example').addEventListener('click', () => {
    transcript.value = EXAMPLE_TEXT;
    resetResult();
    renderResult(EXAMPLE_RESULT, true);
});

transcript.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        submit();
    }
});


// Формирование Markdown-документа

function createMarkdown() {
    if (!currentResult) return '';

    const lines = [
        '# Резюме встречи',
        '',
        '## Краткое резюме',
        '',
        currentResult.summary,
        '',
        '## Задачи',
        ''
    ];

    if (isExample) {
        lines.splice(1, 0, '', '*Демонстрационный результат*');
    }

    if (currentResult.tasks.length === 0) {
        lines.push('На встрече не обсуждали задачи.');
    }

    currentResult.tasks.forEach((task, index) => {
        lines.push(`${index + 1}. ${task.title}`);

        if (task.owner) {
            lines.push(`   - Ответственный: ${task.owner}`);
        }

        if (task.deadline) {
            lines.push(`   - Срок: ${task.deadline}`);
        }
    });

    return lines.join('\n');
}


// Копирование результата

$('copy').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(createMarkdown());

        $('copy-label').textContent = 'Скопировано';

    } catch {
        $('copy-label').textContent = 'Скачайте файл';
    }

    setTimeout(() => {
        $('copy-label').textContent = 'Копировать';
    }, 2000);
});


// Скачивание результата

$('download').addEventListener('click', () => {
    const blob = new Blob(
        [createMarkdown()],
        { type: 'text/markdown;charset=utf-8' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = 'meeting-brief.md';
    link.click();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
});


// Окно справки

$('help').addEventListener('click', () => {
    $('help-dialog').showModal();
});

$('close-help').addEventListener('click', () => {
    $('help-dialog').close();
});

$('understood').addEventListener('click', () => {
    $('help-dialog').close();
});


// Инициализация

updateCounts();
setState('empty');