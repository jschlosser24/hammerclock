# Hammer & Clock

A time tracking and client billing application built with Expo and React Native.

## Features

- 🔐 Authentication with Clerk
- 📊 Dashboard for time tracking
- 👥 Client management
- 🌙 Dark mode support
- 📱 Cross-platform (iOS, Android, Web)

## Tech Stack

- **Framework**: Expo Router
- **Language**: TypeScript
- **Styling**: NativeWind (Tailwind CSS for React Native)
- **Authentication**: Clerk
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

3. Create a `.env` file in the root directory and add your Clerk publishable key:
```bash
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_key_here
```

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
│   ├── (app)/             # Protected app routes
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
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
```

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

