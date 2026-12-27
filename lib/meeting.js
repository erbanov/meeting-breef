async function analyzeWithModelScope(transcript, env) {
    const response = await fetch(
        'https://api-inference.modelscope.ai/v1/chat/completions',
        {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${env.MODELSCOPE_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: env.MODELSCOPE_MODEL,
                messages: [
                    {
                        role: 'system',
                        content: 'Ты помощник по анализу встреч. Составь краткое резюме встречи на русском языке.'
                    },
                    {
                        role: 'user',
                        content: transcript
                    }
                ],
                stream: false
            }),
            signal: AbortSignal.timeout(60000)
        }
    );

    if (!response.ok) {
    const details = await response.text();

    console.error('Ответ ModelScope:', details);

    throw new Error(`Ошибка ModelScope: ${response.status}`);
    }

    const data = await response.json();

    return data.choices[0].message.content;
}

export async function handleAnalyze(request, env = process.env) {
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

    try {
        const answer = await analyzeWithModelScope(transcript.trim(), env);

        return Response.json(
            { answer },
            {
                headers: {
                    'Content-Type': 'application/json; charset=utf-8'
                }
            }
        );
    } catch (error) {
        console.error(error.message);

        return Response.json(
            { error: 'Ошибка при обращении к языковой модели' },
            {
                status: 502,
                headers: {
                    'Content-Type': 'application/json; charset=utf-8'
                }
            }
        );
    }
}