# Hammer & Clock

A time tracking and client billing application built with Expo and React Native.

## Features

- 🔐 Authentication with Clerk
- 🗄️ Database with Supabase (integrated with Clerk auth)
- 📊 Dashboard for time tracking
- 👥 Client management
- 🌙 Dark mode support
- 📱 Cross-platform (iOS, Android, Web)

## Tech Stack

- **Framework**: Expo Router
- **Language**: TypeScript
- **Styling**: NativeWind (Tailwind CSS for React Native)
- **Authentication**: Clerk
- **Database**: Supabase (with Clerk JWT integration)
- **UI Components**: React Native

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Expo CLI installed globally: `npm install -g expo-cli`

### Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd hammerclock
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory and add your environment variables:
```bash
# Clerk Authentication
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_key_here

# Supabase Database
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

See `docs/CLERK_SUPABASE_SETUP.md` for detailed integration setup.

4. Start the development server:
```bash
npm start
```

### Running on Different Platforms

- **Web**: `npm run web`
- **iOS**: `npm run ios` (requires Mac with Xcode)
- **Android**: `npm run android` (requires Android Studio)

## Project Structure

```
hammerclock/
├── app/                    # Expo Router pages
│   ├── (tabs)/             # Protected app routes
│   │   ├── dashboard.tsx
│   │   └── clients.tsx
│   └── (auth)/            # Authentication routes
│       ├── sign-in.tsx
│       └── sign-up.tsx
├── components/            # Reusable components
├── constants/             # App constants and theme
├── lib/                   # Utility functions
└── assets/               # Images, fonts, etc.
```

## Environment Variables

Create a `.env` file with the following variables:

```bash
# Clerk Authentication
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...

# Supabase Database
EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

**Setup Instructions:**
- See `docs/CLERK_SUPABASE_SETUP.md` for complete integration setup
- See `docs/QUICK_START.md` for quick usage examples

## Deployment

### Web Deployment

Build for web:
```bash
npm run build:web
```

Deploy to Vercel:
```bash
npm run deploy:web
```

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

