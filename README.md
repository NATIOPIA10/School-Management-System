# Acadex — School Management System

Modern school administration dashboard built with React, TypeScript, and Tailwind CSS, bundled with a ready-to-import **Laragon (MySQL / MariaDB + PHP PDO)** backend schema and REST API.

## Local Development with Laragon & GitHub

1. **Clone from GitHub**:
   ```bash
   git clone https://github.com/<your-username>/<your-repo>.git
   cd <your-repo>
   ```
2. **Import Database in Laragon**:
   - Start **Laragon** (`Start All` for Apache/Nginx + MySQL).
   - Open **Database** (HeidiSQL) or phpMyAdmin (`http://localhost/phpmyadmin`).
   - Import `laragon/schema.sql` to create the `acadex_school` database and seed initial tables.
3. **Run PHP API via Laragon (optional)**:
   - Copy or symlink `laragon/` into `C:\laragon\www\acadex-api\`.
   - Test the students endpoint at `http://localhost/acadex-api/api/students.php`.
4. **Run Frontend Dashboard**:
   ```bash
   npm install
   npm run dev
   ```
