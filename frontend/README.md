# My Website

A professional website starter built with **Next.js 15**, **TypeScript**, **Tailwind CSS v4**, and modern tooling.

## 🚀 Tech Stack

- **Framework**: Next.js 15 (App Router, React Server Components)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS v4 (new engine, faster builds)
- **Bundler**: Turbopack (Rust-based, incredibly fast)
- **Code Quality**: ESLint + Prettier + Husky + lint-staged
- **SEO**: next-sitemap (sitemap.xml, robots.txt)
- **Package Manager**: pnpm

## 📦 Features

- ✅ Next.js 15 with App Router
- ✅ TypeScript with strict configuration
- ✅ Tailwind CSS v4 with custom design system
- ✅ ESLint (Next.js core-web-vitals + TypeScript + Prettier)
- ✅ Prettier with Tailwind CSS plugin
- ✅ Husky pre-commit hooks
- ✅ lint-staged for staged files
- ✅ SEO optimized (metadata, Open Graph, Twitter Cards, sitemap, robots.txt)
- ✅ Dark mode support
- ✅ Responsive design system
- ✅ Accessible semantic HTML
- ✅ Professional component library (buttons, inputs, cards, etc.)

## 🛠️ Getting Started

### Prerequisites

- Node.js 18+
- pnpm 9+

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd my-website

# Install dependencies
pnpm install

# Start development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 📜 Available Scripts

| Command             | Description                             |
| ------------------- | --------------------------------------- |
| `pnpm dev`          | Start development server with Turbopack |
| `pnpm build`        | Build for production                    |
| `pnpm start`        | Start production server                 |
| `pnpm lint`         | Run ESLint                              |
| `pnpm lint:fix`     | Run ESLint with auto-fix                |
| `pnpm format`       | Format code with Prettier               |
| `pnpm format:check` | Check code formatting                   |
| `pnpm type-check`   | Run TypeScript type checking            |

## 🏗️ Project Structure

```
my-website/
├── .husky/                 # Git hooks
├── public/                 # Static assets
├── src/
│   ├── app/                # Next.js App Router pages
│   │   ├── globals.css     # Global styles + Tailwind
│   │   ├── layout.tsx      # Root layout + metadata
│   │   └── page.tsx        # Home page
│   ├── components/         # React components
│   │   └── CurrentYear.tsx # Dynamic year component
│   └── lib/                # Utility functions (add as needed)
├── .prettierrc             # Prettier configuration
├── eslint.config.mjs       # ESLint configuration
├── next-sitemap.config.js  # Sitemap configuration
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
└── README.md
```

## 🎨 Design System

The project includes a complete design system in `src/app/globals.css`:

### Colors

- **Primary**: Blue scale (50-950)
- **Neutral**: Gray scale (50-950)
- **Semantic**: Background, foreground, borders

### Components

- `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-outline`, `.btn-ghost`
- `.input`, `.label`
- `.card`, `.card-hover`
- `.container`
- `.link`

### Typography

- `.heading-1` through `.heading-4`
- `.text-body`, `.text-body-lg`, `.text-muted`

### Utilities

- `.text-balance`
- `.animate-in`

## 🔧 Configuration

### Tailwind CSS

Custom theme in `src/app/globals.css` using `@theme` directive.

### ESLint

Extended from `eslint-config-next` with Prettier integration.

### Prettier

Configured with Tailwind CSS plugin for class sorting.

### Husky

Pre-commit hook runs `lint-staged` on staged files.

## 📱 Deployment

### Vercel (Recommended)

```bash
pnpm build
# Push to GitHub, connect to Vercel
```

### Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
EXPOSE 3000
CMD ["pnpm", "start"]
```

## 🔒 Environment Variables

Create `.env.local` for local development:

```env
# Optional: Analytics, API keys, etc.
NEXT_PUBLIC_GA_ID=
```

## 📄 License

MIT License - feel free to use for personal or commercial projects.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run `pnpm lint` and `pnpm type-check`
5. Submit a pull request

---

Built with ❤️ using Next.js 15
