# Putting Pariksha Path online

The site is a folder of static files served by nginx. The server does not need Node.

HTTPS is required. Without it, browsers turn off offline use and the storage that keeps students' progress.

## 1. DNS

| Type | Name            | Value                                          |
| ---- | --------------- | ---------------------------------------------- |
| A    | `pariksha-path` | your server's IPv4 address                     |
| AAAA | `pariksha-path` | your server's IPv6 address, only if it has one |

Do not add an AAAA record for a server without working IPv6. Check with `dig +short pariksha-path.parassharma.com`.

## 2. Folders on the server

```sh
sudo mkdir -p /var/www/pariksha-path/releases /var/www/certbot
sudo chown -R YOUR_USER: /var/www/pariksha-path
```

## 3. Certificate

nginx cannot start the HTTPS block before the certificate exists, so get it first.

```sh
sudo apt install nginx certbot rsync
```

Put only the first `server { ... }` block (port 80) of `nginx.conf` in `/etc/nginx/sites-available/pariksha-path`, then:

```sh
sudo ln -s /etc/nginx/sites-available/pariksha-path /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/certbot -d pariksha-path.parassharma.com \
  --deploy-hook "systemctl reload nginx"
```

Certbot renews by itself. Check that with `sudo certbot renew --dry-run` and `systemctl list-timers | grep certbot`.

## 4. First deploy

From your computer, in the project folder:

```sh
export DEPLOY_HOST=your.server DEPLOY_USER=your_user DEPLOY_PATH=/var/www/pariksha-path
npx playwright install chromium   # once
deploy/deploy.sh
```

Now replace the server's config with the whole `nginx.conf` and reload:

```sh
sudo nginx -t && sudo systemctl reload nginx
```

`http2 on;` needs nginx 1.25.1 or newer. On an older version, delete that line and write `listen 443 ssl http2;`.

## 5. Check it

```sh
curl -sI http://pariksha-path.parassharma.com | grep -i location          # goes to https
curl -sI https://pariksha-path.parassharma.com/today | head -1             # 200
curl -sI https://pariksha-path.parassharma.com/sw.js | grep -i cache       # no-cache
curl -sI https://pariksha-path.parassharma.com/assets/nope.js | head -1    # 404
curl -s https://pariksha-path.parassharma.com | grep -c Content-Security-Policy   # 1
curl -s https://pariksha-path.parassharma.com/cbse/class-10/science/ | grep -c '<h1>CBSE Class 10 Science'   # 1
curl -sI https://pariksha-path.parassharma.com/cbse/nope/ | head -1        # 404
curl -s https://pariksha-path.parassharma.com/sitemap.xml | grep -c '<loc>'   # 64
```

## Later

- `deploy/deploy.sh` runs every check, uploads to a new folder and switches a link, so visitors never see half a release.
- `deploy/deploy.sh rollback` returns to the previous release. Running it again goes forward.
- The previous release's hashed files stay available for pages that were open during a deploy.
- The last 5 releases are kept. Change that with `DEPLOY_KEEP`.

When `nginx.conf` changes, copy it to the server again, then run `sudo nginx -t && sudo systemctl reload nginx`. Do this after the files of that release are up.

To be found in searches, add the site once in Google Search Console and Bing Webmaster Tools and give them `https://pariksha-path.parassharma.com/sitemap.xml`.

Nothing deploys by itself. There is no CI, so `deploy/deploy.sh` runs all the checks on your computer and stops if any fail.
