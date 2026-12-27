export async function handleAnalyze(request) {
    if (request.method !== 'POST') {
        return Response.json(
            { error: 'Используйте метод POST' },
            { status: 405 }
        );
    }

    let body;

    try {
        body = await request.json();
    } catch {
        return Response.json(
            { error: 'Некорректный JSON' },
            { status: 400 }
        );
    }

    const transcript = body?.transcript;

    if (typeof transcript !== 'string' || !transcript.trim()) {
        return Response.json(
            { error: 'Введите текст встречи' },
            { status: 400 }
        );
    }

    return Response.json(
    {
        message: 'Текст успешно получен',
        characters: transcript.trim().length
    },
    {
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
}