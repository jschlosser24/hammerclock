# Invoice PDF Generation Backend

A Node.js backend service for generating PDF invoices and bulk downloads as ZIP files.

## Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Configuration

Copy `.env.example` to `.env` and configure if needed:

```bash
cp .env.example .env
```

Default configuration uses port `3001`.

### 3. Running the Server

**Development mode** (with auto-reload):

```bash
npm run dev
```

**Production mode** (compiled):

```bash
npm run build
npm start
```

## API Endpoints

### Generate Single Invoice PDF

**POST** `/api/generate-invoice-pdf`

Request body:

```json
{
  "client": {
    "first_name": "John",
    "last_name": "Doe",
    "email": "john@example.com",
    "phone": "555-1234",
    "first_street": "123 Main St",
    "city": "New York",
    "state": "NY",
    "zip": "10001"
  },
  "user": {
    "first_name": "Jane",
    "last_name": "Smith",
    "company_logo_url": "https://example.com/logo.png"
  },
  "items": [
    {
      "description": "Installation Work",
      "quantity": 8,
      "unit_price": 100,
      "total": 800,
      "type": "work"
    },
    {
      "description": "Materials",
      "quantity": 1,
      "unit_price": 200,
      "total": 200,
      "type": "material"
    }
  ],
  "total": 1000,
  "invoiceNumber": "INV-20260311-doe",
  "invoiceDate": "2026-03-11",
  "dueDate": "2026-04-10",
  "format": "format-a"
}
```

Response: PDF file (binary)

### Generate Bulk Invoices as ZIP

**POST** `/api/generate-invoices-zip`

Request body:

```json
{
  "invoices": [
    {
      /* invoice object 1 */
    },
    {
      /* invoice object 2 */
    }
  ]
}
```

Response: ZIP file containing all PDFs (binary)

### Health Check

**GET** `/health`

Response:

```json
{
  "status": "ok",
  "timestamp": "2026-03-11T12:34:56.789Z"
}
```

## How to Use with the Frontend

1. Ensure the backend is running on `http://localhost:3001` (or configure `EXPO_PUBLIC_PDF_API_URL` env var)
2. Call the frontend functions from `lib/invoiceGenerator.tsx`:

```typescript
import {generateInvoicePDF, downloadInvoicePDF, generateInvoiceZip, downloadInvoicesZip} from '@/lib/invoiceGenerator';

// Single invoice
const pdfBlob = await generateInvoicePDF(invoiceOptions);
await downloadInvoicePDF(pdfBlob, invoiceNumber);

// Bulk invoices
const zipBlob = await generateInvoiceZip(invoiceOptionsArray);
await downloadInvoicesZip(zipBlob, 'invoices.zip');
```

## Requirements

- Node.js 14+
- npm or yarn

## Dependencies

- **express** - Web framework
- **pdfkit** - PDF generation
- **jszip** - ZIP file creation
- **cors** - Cross-origin support

