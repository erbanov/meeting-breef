import http from 'node:http';
import { readFile } from 'node:fs/promises';

const assets = {
    '/': ['index.html', 'text/html; charset=utf-8'],
    '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
    '/favicon.svg': ['favicon.svg', 'image/svg+xml']
};

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const asset = Object.hasOwn(assets, url.pathname)
        ? assets[url.pathname]
        : null;

    if (!asset) {
        res.writeHead(404);
        res.end('Not found');
        return;
    }

    try {
        const file = await readFile(
            new URL('./public/' + asset[0], import.meta.url)
        );

        res.writeHead(200, {
            'Content-Type': asset[1]
        });

        res.end(file);
    } catch (error) {
        res.writeHead(500);
        res.end('Internal server error');
    }
});

const port = Number(process.env.PORT || 3000);

server.listen(port, () => {
    console.log(`Сервер запущен: http://localhost:${port}`);
});