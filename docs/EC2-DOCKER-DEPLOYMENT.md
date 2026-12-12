# Deploy QuickShare+ to EC2 with Docker Compose

This guide runs the complete site on one Ubuntu EC2 server. Docker Compose starts four containers:

| Container | Job | Publicly reachable? |
| --- | --- | --- |
| `web` (Caddy + built React app) | Serves the website, HTTPS, and forwards `/api` requests | Yes, ports 80 and 443 |
| `api` (Express) | Login, OTP, file, sharing, and AI endpoints | No; reachable through `web` only |
| `ml` (Flask + Gunicorn) | Private similarity and activity analysis | No |
| `mongo` | Account and file metadata database | No; stored in a Docker volume |
| S3, SMTP, Gemini | AWS and external services | Outbound connections from the API |

The browser uses the same website address for the frontend and `/api`, so the production build does not contain a localhost API address. Caddy obtains and renews the HTTPS certificate after the domain points to the server and ports 80/443 are reachable.

## 1. Prepare AWS and your domain

1. Create an Ubuntu LTS EC2 instance. Allow enough memory for MongoDB, Node, and the Python ML service; 4 GiB RAM is a sensible starting point for this single-server student deployment.
2. Allocate and associate an Elastic IP so your server address does not change when the instance is stopped and started.
3. In the EC2 security group, allow inbound **SSH (22) from your IP only**, plus **HTTP (80)** and **HTTPS (443)** for public website access. Do not open MongoDB 27017, API 5000, ML 8000, or Vite 5173 to the internet. AWS documents example web-server rules in its [EC2 security group guide](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-rules-reference.html).
4. At your domain provider, create an **A record** for your chosen host name (for example, `files.yourdomain.com`) pointing to the Elastic IP. Wait for DNS to update before starting Caddy, or certificate issuance may fail.

## 2. Install Docker on EC2

Connect to the instance over SSH, then follow Docker's current [official Ubuntu installation guide](https://docs.docker.com/engine/install/ubuntu/). Install Docker Engine and the Compose plugin. Confirm they are available:

```bash
docker --version
docker compose version
```

Docker's [Compose production guide](https://docs.docker.com/compose/how-tos/production/) describes running a multi-container app on one server with restart policies, production settings, and rebuilds.

## 3. Put the project on the server

Place the project files on EC2 using a private Git repository or a secure file transfer. Do not upload `server/.env`, `ml-service/.env`, or any other real `.env` file to GitHub. From the project directory on EC2, check that `compose.yaml`, `client/`, `server/`, and `ml-service/` are present.

## 4. Create production settings

From the project directory on EC2, create two private settings files. The first configures Compose; the second contains only API settings and service credentials:

```bash
cp .env.production.example .env
nano .env
cp server/.env.production.example server/.env.production
nano server/.env.production
```

Fill the blank values in the root `.env`:

| Setting | What to enter |
| --- | --- |
| `DOMAIN_NAME` | Your DNS host name only, such as `files.yourdomain.com` (no `https://`) |
| `FRONTEND_ORIGIN` | The full website address, such as `https://files.yourdomain.com` |
| `S3_BUCKET` | Your exact S3 bucket name |
| `MONGO_ROOT_PASSWORD` | A new random hexadecimal password used only by MongoDB setup and health checks |
| `MONGO_APP_PASSWORD` | A different random hexadecimal password for the API's database-only account |
| `ML_SERVICE_SECRET` | A separate random secret shared by the API and ML containers |

Fill `server/.env.production` with the API's secrets and external service settings:

| Setting | What to enter |
| --- | --- |
| `JWT_SECRET` | A separate random secret used to sign login tokens |
| `AES_KEY_HEX` | Your existing 64-character encryption key if you need to open files already encrypted with it; otherwise create a new one. Back it up securely—losing it makes those files unreadable. |
| `AWS_REGION` | Your bucket's AWS region, such as `ap-south-1` |
| `GEMINI_API_KEY` | Your Gemini key for the AI features |
| `SMTP_USER`, `SMTP_PASS` | Your Gmail address and Gmail App Password for OTP email |
| `MAIL_FROM` | A sender name and address authorized by your Gmail setup |

Keep the same `ML_SERVICE_SECRET` only in the root `.env`; Compose passes it to the API and ML containers. The API uses a separate MongoDB account that can read and write the QuickShare+ database; the MongoDB root password is not given to the API.

Generate a random hexadecimal value in the EC2 terminal with:

```bash
openssl rand -hex 32
```

Run it separately for each new password and secret. Put the database passwords, domain settings, bucket, and ML secret in root `.env`; put the JWT secret in `server/.env.production`. For `AES_KEY_HEX`, use your existing key if you need to open existing encrypted files; otherwise use a fresh value. It must be exactly 64 hexadecimal characters. Never paste secrets into chat or commit either settings file.

For S3 access, use an **EC2 IAM role** limited to this bucket when possible. If you use the `QuickShareApp` IAM user's access keys instead, uncomment and fill both `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` in `server/.env.production`, then protect that file. Do not create root-user keys.

## 5. Start the site

Still in the project directory, check the Compose settings and start the stack:

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Open `https://` followed by your domain in a browser. Caddy needs public DNS and inbound ports 80 and 443 to issue and renew HTTPS certificates. If the site does not start, inspect service logs:

```bash
docker compose logs --tail=100 web api ml mongo
```

The API health endpoint is available through the website at `https://YOUR_DOMAIN/api/health`. Then register an account, confirm the email OTP, and upload a small test file. A successful upload should appear in **My files** and create an object in the private S3 bucket.

## Updating the deployment

After transferring or pulling a code update, rebuild and restart the containers:

```bash
docker compose up -d --build
docker compose ps
```

## Data and security notes

- MongoDB data lives in the `mongo_data` Docker volume. It survives container rebuilds, but it is still on the EC2 disk; set up regular backups and consider a managed database for important data.
- Encrypted file bytes live in S3. Preserve the matching `AES_KEY_HEX` securely and keep S3 private.
- Only the Caddy web container publishes ports. The database and internal APIs are not exposed on EC2 host ports.
- The MongoDB root account is limited to the database container. Compose creates a separate `readWrite` account for QuickShare+ on the first initialization. The initialization script runs only when the Mongo data volume is empty.
- EC2 and S3 may incur AWS charges. Check the AWS console's billing and free-tier information for your account before leaving resources running.
