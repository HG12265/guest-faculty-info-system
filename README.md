# Guest Faculty Information & Academic Dossier Management System

GF-IMS is a standalone React, Express and MySQL application for guest faculty onboarding, academic dossiers and accreditation reporting. It includes a Super Admin portal, a Guest Faculty portal, and a printable public academic CV.

## Start locally

You need Node.js 20.19 or later and MySQL 8.0 or later. The included Docker Compose file starts MySQL 8.4. An existing MySQL installation also works.

1. Open the extracted `gf-ims` folder. Copy `.env.example` to `.env` using `cp .env.example .env` on macOS/Linux or `Copy-Item .env.example .env` in PowerShell.
2. Set `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. Use an administrator password with at least 6 characters. Generate a JWT secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Set `UNIVERSITY_NAME` to the institution’s display name.
3. Run these commands from the project root.

   ```bash
   npm ci
   docker compose up -d --wait mysql
   npm run db:init
   npm run dev
   ```

   For an existing MySQL server, create the database and an application user first, set the correct `DB_*` values, and omit the Docker Compose command. The database user needs schema-creation permissions for `db:init` and read/write permissions when serving the app.

4. Open [http://localhost:5173/auth/login](http://localhost:5173/auth/login), select **Super Admin**, and sign in with the administrator values in `.env`. Add a department, then create a guest faculty account.

The database initializer is safe to rerun on an initialized database. It creates the administrator only when that email is absent. The API uses port 4000 by default. The `PORT` value configures the API and the Vite development proxy. For a single-server production build, run `npm run build` then `npm start` with `NODE_ENV=production`. Set `APP_URL` and `APP_ORIGIN` to the live HTTPS origin, and configure `TRUST_PROXY_HOPS` only when the deployment uses a known reverse proxy. Keep MySQL and the directory named by `UPLOAD_DIR` on durable storage.

### Optional demo data

Use this on a development database. Set `DEMO_FACULTY_PASSWORD` in `.env` and run `npm run db:seed` after database initialization. This adds four example departments and six synthetic faculty accounts. Two sign-in examples are below. Both use the configured demo password.

| Email | Account state |
|---|---|
| `meera.raman@faculty.example.test` | Registered, with a published CV and sample dossier records |
| `anjali.devi@faculty.example.test` | Awaiting first-login password change |

## Portal features

| Role | Workflow |
|---|---|
| Super Admin | Manage departments, onboard faculty, view the directory and academic dossiers, monitor registration and completion, reset passwords, activate or deactivate accounts, and export accreditation reports. |
| Guest Faculty | Change the temporary password at first sign-in. Edit personal information, upload a photo and PDF résumé, manage academic records and certificates, add scholarly links, and preview or publish the academic CV. |
| Public Viewer | Open `/guest-faculty/profile?id=<id>` for a published CV. View academic sections and print the full CV or save it to PDF. |

Dossier completion measures six items equally: primary mobile number, joining date, photo, résumé, a qualification, and a research interest. Registration records the first successful password change. A subsequent reset restores the mandatory password-change step and ends previous sessions.

The public CV starts unpublished and can be published or withdrawn from **Personal Profile**. It includes official contact and academic records. Personal contact, addresses, payroll details and documents are private. Deactivation hides the profile and revokes portal access.

### Credential delivery

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM` and, if required, `SMTP_USER` and `SMTP_PASSWORD`. Onboarding sends credentials with the sign-in URL. The admin can choose whether to send a reset email. If SMTP is unset or an email fails, the confirmation dialog provides a one-time **Copy credentials** action. MySQL stores bcrypt password hashes, and the dialog clears the temporary password when it closes.

### Dossier and reporting

The dossier includes qualifications, experience, publications, projects and grants, patents, copyrights, PhD guidance, awards, seminars, invited talks, foreign visits, specializations, positions held and academic webpages. Attach PDF evidence to a record from its paperclip action. Each PDF can be up to 10 MB. Profile photos accept JPEG, PNG and WebP up to 5 MB.

**Reports & Exports** generates a detailed Excel workbook with a sheet for each module, a consolidated PDF summary and a directory CSV. Choose a department or include the full faculty directory.

## API and verification

Private APIs under `/api/admin` and `/api/faculty` use an expiring JWT in the `Authorization: Bearer <token>` header. Faculty routes derive ownership from the authenticated faculty account. Record collections support `GET` and `POST`. Individual records support `GET`, `PUT` and `DELETE`. File uploads use the multipart field `file`.

```bash
npm run typecheck
npm run build
npm test
```

To run the API integration suite, point the `DB_*` settings and `UPLOAD_DIR` at a disposable test environment, choose a database name ending in `_test`, configure the initial admin and JWT secret, run `npm run db:init`, then run the suite with `GF_IMS_TEST_DB=1`.
