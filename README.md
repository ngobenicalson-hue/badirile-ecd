# Badirile Early Childhood Development Centre — Registration Web App

Mobile-friendly registration portal for **Badirile Early Childhood Development Centre**, located at **Brandvlei Badirile Location, Randfontein, 1759**.

## Features Included

- **Brand & Design**: Bright yellow (`#FCC802`), blue, green, and orange playful crèche design using the attached Badirile artwork as the seamless full-screen background and official Badirile logo at the top (replaceable anytime in **Fees & Logo Settings**).
- **WhatsApp on Every Page**: Floating green WhatsApp button linking to **`066 160 9051`** (`https://wa.me/27661609051`).
- **Parent Registration (3 Easy Steps)**:
  1. **Parent Details**: First Name, Surname, ID Number, Address, Phone Number, Next of Kin (Name, Surname, Relationship, Phone), Certified ID Copy upload (photo/PDF), Password creation, and POPIA consent.
  2. **Child Details**: First Name, Surname, optional Child ID Number, Date of Birth (auto-calculates age live), Allergies (with quick **None** button), optional Medical Conditions, Emergency Number (quick-copy from Parent or Next of Kin), and optional Birth Certificate / Clinic Card upload.
  3. **Fees & Payment (shown before Submit)**: Administration/Registration Fee (`R100` once-off), Monthly School Fees (`R300`/month), Aftercare (`R0`), Transport (`R0`), Stationery (`R0`), **Total Due on Registration: R400** (`R100 + R300`), Payment Date selector (`1st`, `7th`, `15th`, or `25th`), and Payment Method selector (`Cash`, `EFT`, or `Capitec Pay`).
- **Private Parent Portal**: Parents log in with Phone/ID + Password and see **only their own family** with masked ID numbers by default (tap Show/Hide to reveal), application status, fee payment status, missing-document upload buttons, and **Register Another Child**.
- **Admin Dashboard (Admin Only)**:
  - Summary KPIs (Total Children, Missing ID Copies, R100 Admin Paid/Unpaid, R300 Monthly Paid/Unpaid, Collected & Estimated Monthly Total)
  - Instant search by child name, parent name, ID, or phone
  - Filter by status (`Pending`, `Approved`, `Rejected`), `Missing ID Copy`, `R100 Unpaid`, `R300 Unpaid`, and payment date (`1st`/`7th`/`15th`/`25th`)
  - View/Edit modal with full unmasked parent ID, document previewer, live editable fees (Aftercare, Transport, Stationery, Admin, Monthly), Approve/Reject buttons, Admin note, and direct WhatsApp Parent button
  - **Department of Social Development Exports**: **Excel (`.xls`)**, **CSV (`.csv`)**, **DSD PDF (`.pdf`)**, and **Print Register**

## Demo Login Details (for Testing)

- **Admin Login**: `admin@badirile.co.za` | Password: `Badirile2026!`
- **Demo Parent Login**: Phone `0825550142` | Password: `Parent123!`

> **Important Security / Production Note**: This standalone web app stores data in the browser (`localStorage`) so you can test and preview everything immediately with zero server setup. Because `localStorage` is stored per device/browser, **for live multi-parent use across different phones**, connect the forms and dashboard to a hosted backend such as **Supabase** or **Firebase** (with authentication, Row-Level Security so parents only read their own records, encrypted storage buckets for ID copies/birth certificates, and HTTPS).

## Project Structure

- `index.html` — All views, modals, WhatsApp button, and POPIA notices
- `styles.css` — Mobile-first design system matched to `#FCC802`
- `app.js` — Application logic, salted SHA-256 hashing, image compression, Excel/CSV/PDF export generators
- `assets/badirile-bg.jpg` — Official Badirile artwork background (and `badirile-bg-opt.jpg` web-optimized copy)
- `assets/badirile-logo.jpg` — Official Badirile centre logo (and `badirile-logo-opt.jpg` cropped header badge copy)

## Running Locally or Deploying

- **Open locally**: Double-click `index.html` or run `python3 -m http.server 8000` inside this folder.
- **Free static hosting**: Drag the `badirile-ecd/` folder into **Netlify Drop**, **Vercel**, or **GitHub Pages**.
