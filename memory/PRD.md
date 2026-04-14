# STRAIGHT LINE d.o.o. - Boat Brokerage Platform
## Product Requirements Document

### Overview
Multi-language boat brokerage mobile application for STRAIGHT LINE d.o.o. (Croatian company). Connects Croatian clients with professional French boat suppliers through a curated platform.

### Company Details
- **Name**: STRAIGHT LINE d.o.o.
- **Address**: Ul. Ante Starčevica 10, 232333 Privlaka, Croatia
- **Phone**: +385 0991904797
- **Email**: straightline.zd@gmail.com
- **Business**: Posredovanje pri kupnji plovila (Boat purchase brokerage)

### User Roles
1. **Super Admin** - Full control: manage boats, approve/reject clients, see all reservation requests, manage collaborators
2. **Collaborator** - Limited access: can add/edit boat listings and photos, no access to client requests
3. **Client** - Must request access and wait for admin approval before browsing boats

### Core Features
- **Authentication**: JWT-based with 3 user roles, approval system for clients
- **Boat Management**: Full CRUD with 3-15 photos + optional video, comprehensive specs
- **Boat Specs**: Model, manufacturer, year, dimensions, engine details (type, manufacturer, PS, hours), condition (new/used), options, inventory, last service
- **Reservation Requests**: Clients submit requests visible only to super admin
- **PDF Generation**: One-click PDF with all boat details, photos, company info, T&C
- **Multi-language**: English (default), French, Croatian with seamless switching
- **Admin Panels**: Full admin panel for super admin, limited boat management for collaborators

### Technical Stack
- **Frontend**: React Native (Expo SDK 54) with expo-router
- **Backend**: FastAPI (Python) with MongoDB
- **Auth**: JWT Bearer tokens with bcrypt password hashing
- **PDF**: fpdf2 library
- **Photos**: Stored as base64 in MongoDB (boat_photos collection)

### Color Theme
- Background: #050505 (black)
- Primary: #D4AF37 (gold)
- Surface: #121212 (dark charcoal)

### API Endpoints
- Auth: /api/auth/register, /api/auth/login, /api/auth/me, /api/auth/refresh
- Users: /api/users, /api/users/{id}/status, /api/users/{id}/role
- Boats: /api/boats, /api/boats/{id}, /api/boats/{id}/photos, /api/boats/{id}/pdf
- Reservations: /api/reservations, /api/reservations/my, /api/reservations/{id}/status
- Stats: /api/stats

### Future Enhancements
- Push notifications for new reservation requests
- Email notifications for client approvals
- Advanced search filters (price range, boat type, condition)
- Favorites/wishlist for clients
- Chat/messaging between admin and clients
- Analytics dashboard with charts
