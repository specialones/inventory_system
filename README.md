# Inventory Pro - Modern Inventory Management System

A comprehensive, web-based inventory management system built with vanilla JavaScript, HTML5, and CSS3, backed by Supabase (PostgreSQL).

## Features

- **User Authentication**: Secure login system with role-based access control
- **Product Management**: Add, edit, delete, and track inventory items
- **Category Management**: Organize products into categories
- **Building/Location Tracking**: Manage inventory across multiple locations
- **Stock Movements**: Track inventory IN/OUT movements with full audit trail
- **Real-time Dashboard**: Visual overview of inventory status and alerts
- **Responsive Design**: Works on desktop and mobile devices
- **Modern UI**: Clean interface with Font Awesome icons

## Tech Stack

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Custom styling with CSS variables for theming
- **Vanilla JavaScript (ES6+)** - No framework dependencies
- **Font Awesome 6.4.0** - Icon library
- **Supabase JS Client** - Database connectivity

### Backend
- **Supabase** - PostgreSQL database with real-time capabilities
- **PostgreSQL** - Relational database with advanced features
  - Row Level Security (RLS)
  - Triggers and functions
  - JSONB support for flexible data

## Project Structure

```
├── index.html          # Main HTML file with all views
├── style.css           # Complete stylesheet
├── app.js              # Main application logic
├── config.js           # Configuration and constants
├── database.sql        # Database schema and migrations
├── logo.png            # Application logo
└── README.md           # This file
```

## Installation

### Prerequisites
- A modern web browser (Chrome, Firefox, Safari, Edge)
- A Supabase account and project

### Setup Steps

1. **Clone or download this repository**

2. **Set up Supabase Database**
   - Create a new project at [supabase.com](https://supabase.com)
   - Go to the SQL Editor in your Supabase dashboard
   - Run the contents of `database.sql` to create all tables, functions, and views

3. **Configure Connection**
   - Open `config.js`
   - Update `SUPABASE_URL` and `SUPABASE_ANON_KEY` with your Supabase project credentials

4. **Deploy**
   - Option A: Host locally using a simple HTTP server
     ```bash
     # Using Python
     python -m http.server 8000
     
     # Using Node.js
     npx serve
     ```
   - Option B: Deploy to any static hosting service (Netlify, Vercel, GitHub Pages)

## Usage

### Login
1. Open `index.html` in your browser
2. Enter your email and password
3. Click "Sign In"

### Dashboard Navigation
- **Dashboard**: Overview of inventory statistics and alerts
- **Products**: Manage inventory items
- **Categories**: Organize product categories
- **Buildings**: Manage storage locations
- **Movements**: View stock movement history
- **Settings**: Configure application settings

### Key Operations
- **Add Product**: Click "+ Add Product" button and fill in details
- **Track Movement**: Record stock IN/OUT movements
- **View Reports**: Check inventory levels and low stock alerts
- **Manage Users**: Admin users can manage team access

## Database Schema

The system includes the following main tables:
- `users` - User accounts and authentication
- `categories` - Product categories
- `buildings` - Storage locations
- `products` - Inventory items
- `movements` - Stock movement records
- `suppliers` - Supplier information
- `system_config` - Application configuration

## Security Features

- Password hashing with pgcrypto
- Row Level Security (RLS) policies
- Role-based permissions
- Session management
- Input sanitization and XSS protection
- SQL injection prevention via parameterized queries

## Customization

### Theming
Edit CSS variables in `style.css` to customize colors:
```css
:root {
    --primary: #4f46e5;
    --secondary: #64748b;
    --success: #22c55e;
    /* ... */
}
```

### Configuration
Modify `config.js` to adjust:
- Password requirements
- Default reorder levels
- Date formats
- Movement types

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## License

This project is provided as-is for educational and commercial use.

## Support

For issues or questions, please check the code comments or contact the development team.

---

**Built with ❤️ using modern web technologies**
