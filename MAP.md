# Mappa Completa del Server M365 Integration Platform

## 🏗️ Architettura Generale

### Stack Tecnologico
- **Runtime**: Node.js con ES Modules
- **Framework**: Express.js
- **Database**: MongoDB (Mongoose)
- **Cache**: Redis
- **Real-time**: Socket.IO
- **Autenticazione**: Microsoft OAuth 2.0 (MSAL)
- **API Esterna**: Microsoft Graph API

### Struttura del Progetto
```
backend/
├── src/
│   ├── app.js              # Configurazione Express e middleware
│   ├── server.js           # Entry point del server
│   ├── config/             # Configurazioni
│   ├── controllers/        # Logica business
│   ├── middleware/         # Middleware personalizzati
│   ├── models/             # Modelli Mongoose
│   ├── routes/             # Definizione delle route
│   ├── services/           # Servizi riutilizzabili
│   └── utils/              # Utility e helper
```

## 🔐 Sistema di Autenticazione

### Flusso OAuth 2.0
1. **Login**: `GET /api/m365/auth/login`
   - Reindirizza l'utente a Microsoft per l'autenticazione
   - Scopes richiesti: Mail, Calendar, Files, Teams, etc.

2. **Callback**: `GET /api/m365/auth/callback`
   - Riceve il codice di autorizzazione
   - Scambia il codice per i token (access + refresh)
   - Crea/aggiorna l'utente nel database
   - Restituisce un JWT per il frontend

3. **Token Management**:
   - JWT per autenticazione frontend-backend
   - Access/Refresh token Microsoft salvati criptati
   - Refresh automatico quando necessario

### Headers Richiesti
```javascript
{
  "Authorization": "Bearer <JWT_TOKEN>",
  "Content-Type": "application/json"
}
```

## 📡 API Endpoints

### Authentication (`/api/m365/auth`)
```javascript
GET    /login                 // Inizia flusso OAuth
GET    /callback              // Callback OAuth
POST   /refresh               // Refresh del token
POST   /logout                // Logout e revoca token
GET    /profile               // Profilo utente corrente
PUT    /preferences           // Aggiorna preferenze utente
```

### Mail (`/api/m365/mail`)
```javascript
// Folders
GET    /folders               // Lista cartelle mail
POST   /folders               // Crea nuova cartella

// Messages
GET    /folders/:folderId/messages    // Lista messaggi in cartella
GET    /messages/:messageId           // Dettagli messaggio singolo
POST   /send                          // Invia email
POST   /messages/:messageId/reply     // Rispondi a email
POST   /messages/:messageId/forward   // Inoltra email
PATCH  /messages/:messageId           // Aggiorna messaggio (letto, flag, etc)
POST   /messages/:messageId/move      // Sposta messaggio
DELETE /messages/:messageId           // Elimina messaggio

// Attachments
GET    /messages/:messageId/attachments/:attachmentId           // Dettagli allegato
GET    /messages/:messageId/attachments/:attachmentId/download  // Download allegato

// Drafts
POST   /drafts                        // Crea bozza
PATCH  /drafts/:messageId             // Aggiorna bozza
POST   /drafts/:messageId/send        // Invia bozza

// Utility
GET    /search                        // Cerca messaggi
GET    /settings                      // Impostazioni mailbox
```

### Files (`/api/m365/files`)
```javascript
// Drives & Sites
GET    /drives                        // Lista drives (OneDrive, SharePoint)
GET    /sites                         // Lista siti SharePoint
GET    /sites/:siteId/libraries       // Librerie documenti del sito

// Files & Folders
GET    /drives/:driveId/items/:folderId/children     // Lista file in cartella
GET    /drives/:driveId/items/:fileId                // Dettagli file
GET    /drives/:driveId/items/:fileId/content        // Download file
POST   /drives/:driveId/items/:folderId/children     // Upload file
POST   /drives/:driveId/items/:parentId/folder       // Crea cartella
PATCH  /drives/:driveId/items/:itemId                // Rinomina file/cartella
PATCH  /drives/:driveId/items/:itemId/move           // Sposta file/cartella
POST   /drives/:driveId/items/:itemId/copy           // Copia file/cartella
DELETE /drives/:driveId/items/:itemId                // Elimina file/cartella

// Sharing & Collaboration
POST   /drives/:driveId/items/:itemId/share          // Condividi file/cartella
GET    /drives/:driveId/items/:itemId/thumbnails     // Miniature file
GET    /drives/:driveId/items/:fileId/editor         // URL editor Office 365

// Search
GET    /search                        // Cerca file
```

### Teams (`/api/m365/teams`)
```javascript
// Teams
GET    /                              // Lista teams dell'utente
GET    /:teamId                       // Dettagli team
GET    /:teamId/members               // Membri del team
GET    /:teamId/schedule              // Pianificazione team

// Channels
GET    /:teamId/channels              // Canali del team
GET    /:teamId/channels/:channelId   // Dettagli canale
POST   /:teamId/channels              // Crea canale
PATCH  /:teamId/channels/:channelId   // Aggiorna canale
DELETE /:teamId/channels/:channelId   // Elimina canale
GET    /:teamId/channels/:channelId/members  // Membri del canale
GET    /:teamId/channels/:channelId/files    // File del canale

// Channel Messages
GET    /:teamId/channels/:channelId/messages                    // Messaggi del canale
POST   /:teamId/channels/:channelId/messages                    // Invia messaggio
POST   /:teamId/channels/:channelId/messages/:messageId/replies // Rispondi a messaggio

// Chats
GET    /chats                         // Lista chat dell'utente
GET    /chats/:chatId/messages        // Messaggi della chat
POST   /chats/:chatId/messages        // Invia messaggio chat

// Presence
GET    /presence/:userId              // Stato presenza utente
POST   /presence                      // Aggiorna proprio stato

// Search
GET    /search                        // Cerca messaggi nei teams
```

### Subscriptions (`/api/m365/subscriptions`)
```javascript
POST   /                              // Crea subscription webhook
GET    /                              // Lista subscription utente
GET    /:subscriptionId               // Dettagli subscription
PATCH  /:subscriptionId               // Rinnova subscription
DELETE /:subscriptionId               // Elimina subscription
GET    /stats                         // Statistiche subscription
POST   /notifications                 // Endpoint webhook (pubblico)
```

## 🔌 WebSocket Events (Socket.IO)

### Eventi Client → Server
```javascript
// Connessione (invia token JWT nell'handshake)
socket.auth = { token: jwtToken };

// Sottoscrizioni
socket.emit('subscribe', { 
  resource: 'mail' | 'teams' | 'channel' | 'chat' | 'files',
  resourceId: 'optional-id' 
});

socket.emit('unsubscribe', { 
  resource: 'mail' | 'teams' | 'channel' | 'chat' | 'files',
  resourceId: 'optional-id' 
});

// Messaggistica real-time
socket.emit('sendMessage', {
  type: 'channel' | 'chat',
  to: 'channelId' | 'chatId',
  message: { content, attachments, mentions }
});

// Operazioni file
socket.emit('fileOperation', {
  operation: 'created' | 'updated' | 'deleted' | 'moved',
  fileId: 'file-id',
  fileName: 'file-name'
});

// Presenza
socket.emit('updatePresence', 'available' | 'busy' | 'away' | 'offline');
```

### Eventi Server → Client
```javascript
// Conferme sottoscrizione
socket.on('subscribed', { resource, resourceId });
socket.on('unsubscribed', { resource, resourceId });

// Aggiornamenti real-time
socket.on('mailUpdate', {
  changeType: 'created' | 'updated' | 'deleted',
  messageId, subject, from, receivedDateTime, isRead
});

socket.on('fileUpdate', {
  operation: 'created' | 'updated' | 'deleted' | 'moved',
  fileId, fileName, user, timestamp
});

socket.on('newMessage', {
  type: 'channel' | 'chat',
  channelId/chatId, message, sender, timestamp
});

socket.on('presenceUpdate', {
  userId, email, status, timestamp
});

// Mail specifici
socket.on('unreadCountUpdate', { folderId, unreadCount });
socket.on('mailSent', { subject, to, timestamp });
socket.on('messageUpdated', { messageId, updates });
socket.on('messageMoved', { messageId, destinationId });
socket.on('messageDeleted', { messageId });
```

## 📊 Modelli Dati

### User
```javascript
{
  microsoftId: String,          // ID Microsoft univoco
  email: String,                // Email principale
  displayName: String,          // Nome visualizzato
  givenName: String,            // Nome
  surname: String,              // Cognome
  jobTitle: String,             // Titolo lavorativo
  department: String,           // Dipartimento
  officeLocation: String,       // Sede ufficio
  profilePhoto: String,         // URL foto profilo
  userPrincipalName: String,    // UPN
  tenantId: String,             // ID tenant Microsoft
  
  preferences: {
    theme: 'light' | 'dark' | 'auto',
    language: String,
    timezone: String,
    defaultView: 'dashboard' | 'sharepoint' | 'outlook' | 'teams',
    notifications: {
      email: Boolean,
      desktop: Boolean,
      sound: Boolean
    }
  },
  
  grantedScopes: [String],      // Permessi concessi
  lastLogin: Date,
  lastActivity: Date,
  isActive: Boolean,
  
  subscriptions: [{             // Webhook subscriptions
    resource: String,
    subscriptionId: String,
    expirationDateTime: Date,
    clientState: String
  }],
  
  cache: {                      // Dati cachati per performance
    recentFiles: [{...}],
    favoriteTeams: [{...}],
    favoriteChannels: [{...}],
    mailFolders: [{...}]
  }
}
```

### Token
```javascript
{
  userId: ObjectId,             // Riferimento a User
  microsoftId: String,
  accessToken: String,          // Criptato
  accessTokenExpiresAt: Date,
  refreshToken: String,         // Criptato
  refreshTokenExpiresAt: Date,
  idToken: String,              // Criptato
  tokenType: String,
  scope: String,
  
  metadata: {
    ipAddress: String,
    userAgent: String,
    source: 'login' | 'refresh' | 'admin',
    refreshCount: Number,
    lastRefreshed: Date
  },
  
  isRevoked: Boolean,
  revokedAt: Date,
  revokedReason: String
}
```

### Subscription
```javascript
{
  userId: ObjectId,
  subscriptionId: String,       // ID subscription Microsoft
  resource: String,             // Risorsa monitorata
  changeType: String,           // Tipi di modifiche
  notificationUrl: String,      // URL webhook
  clientState: String,          // Stato client per validazione
  expirationDateTime: Date,
  
  resourceData: {               // Dati specifici risorsa
    teamId: String,
    channelId: String,
    folderId: String,
    driveId: String,
    itemId: String,
    metadata: Mixed
  },
  
  status: 'active' | 'paused' | 'expired' | 'failed' | 'deleted',
  
  statistics: {
    notificationsReceived: Number,
    notificationsProcessed: Number,
    notificationsFailed: Number,
    lastNotificationAt: Date,
    renewalCount: Number,
    lastRenewalAt: Date
  }
}
```

## 🔧 Configurazione Client

### Variabili d'Ambiente Richieste
```env
# Backend URL
REACT_APP_API_URL=http://localhost:3031
REACT_APP_WS_URL=ws://localhost:3031

# Frontend info
REACT_APP_NAME="M365 Integration Platform"
REACT_APP_VERSION="1.0.0"
```

### Inizializzazione Client
```javascript
// HTTP Client (es. Axios)
const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor per aggiungere token
apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Socket.IO Client
const socket = io(process.env.REACT_APP_WS_URL, {
  auth: {
    token: localStorage.getItem('token')
  },
  transports: ['websocket', 'polling']
});
```

## 🚀 Flussi Principali

### 1. Autenticazione Iniziale
```javascript
// 1. Redirect a login
window.location.href = `${API_URL}/api/m365/auth/login`;

// 2. Gestione callback
// URL: /auth/callback?token=<JWT_TOKEN>
const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get('token');
if (token) {
  localStorage.setItem('token', token);
  // Connetti Socket.IO
  // Redirect a dashboard
}
```

### 2. Gestione Email
```javascript
// Lista messaggi
const messages = await apiClient.get('/api/m365/mail/folders/inbox/messages');

// Invia email
await apiClient.post('/api/m365/mail/send', {
  to: [{ address: 'recipient@example.com' }],
  subject: 'Test Email',
  body: {
    contentType: 'html',
    content: '<p>Hello World</p>'
  },
  attachments: []
});

// Sottoscrivi aggiornamenti real-time
socket.emit('subscribe', { resource: 'mail' });
socket.on('mailUpdate', (data) => {
  // Aggiorna UI
});
```

### 3. Gestione File
```javascript
// Lista file
const files = await apiClient.get(
  `/api/m365/files/drives/${driveId}/items/root/children`
);

// Upload file
const formData = new FormData();
formData.append('file', fileBlob);
await apiClient.post(
  `/api/m365/files/drives/${driveId}/items/${folderId}/children`,
  formData,
  { headers: { 'Content-Type': 'multipart/form-data' } }
);

// Real-time updates
socket.on('fileUpdate', (data) => {
  // Aggiorna lista file
});
```

### 4. Teams Integration
```javascript
// Lista teams
const teams = await apiClient.get('/api/m365/teams');

// Invia messaggio canale
await apiClient.post(
  `/api/m365/teams/${teamId}/channels/${channelId}/messages`,
  {
    content: 'Hello Team!',
    contentType: 'html'
  }
);

// Chat real-time
socket.emit('subscribe', { 
  resource: 'channel', 
  resourceId: channelId 
});
socket.on('newMessage', (data) => {
  // Mostra nuovo messaggio
});
```

## 🛡️ Sicurezza e Best Practices

### Rate Limiting
- Default: 100 richieste per 15 minuti
- Auth endpoints: 5 richieste per 15 minuti
- API generale: 60 richieste al minuto

### Token Management
- I token Microsoft vengono refreshati automaticamente
- JWT frontend valido per 7 giorni
- Gestione automatica della scadenza token

### Error Handling
```javascript
// Interceptor per gestione errori
apiClient.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      // Token scaduto - redirect a login
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
```

### Headers di Sicurezza
Il server imposta automaticamente:
- CORS con origine specifica
- Helmet per headers di sicurezza
- Rate limiting per prevenire abusi
- Validazione input su tutti gli endpoint

## 📝 Note Aggiuntive

### Limiti File
- Upload singolo: max 100MB
- Allegati email: max 25MB
- Upload grandi file: usa sessioni di upload

### Paginazione
La maggior parte degli endpoint supporta:
- `$top`: numero di risultati (default: 25-50)
- `$skip`: offset per paginazione
- `$orderby`: ordinamento risultati
- `$filter`: filtri OData
- `$search`: ricerca testuale

### Webhook Subscriptions
- Durata massima: 4230 minuti per la maggior parte delle risorse
- Teams/Chat: 60 minuti
- Rinnovo automatico prima della scadenza
- Validazione con clientState

Questa mappa fornisce una panoramica completa del server M365 Integration Platform, permettendo lo sviluppo di un client completo che sfrutti tutte le funzionalità disponibili.