<div align="center">
  <img src="https://via.placeholder.com/150/020617/06b6d4?text=TR" alt="Talent Radar Logo" width="120" height="120" />
  <h1>🚀 Talent Radar</h1>
  <p><strong>El radar impulsado por Inteligencia Artificial que detecta tu próximo trabajo remoto ideal.</strong></p>
  <a href="https://talentradar.io">🌐 talentradar.io</a>
</div>

---

## 🎯 ¿Qué es Talent Radar?

Buscar trabajo remoto hoy en día es frustrante. Los portales tradicionales están saturados, los filtros son ineficientes y los candidatos envían cientos de currículums a "agujeros negros" corporativos sin recibir respuesta. 

**Talent Radar** es el fin de las búsquedas manuales. Hemos construido un ecosistema inteligente que invierte el proceso:
1. **Tú** subes tu CV en PDF.
2. **Nuestra IA (Google Gemini)** lo lee, analiza tu nivel, detecta tus habilidades reales y tu ubicación.
3. **El Radar** escanea bases de datos globales de trabajo remoto y te devuelve *únicamente* aquellas vacantes que hacen un "Match Perfecto" contigo, categorizadas geográficamente (Locales, Regionales, Internacionales).

Todo envuelto en una interfaz diseñada bajo una estricta **Psicología del Color**. Utilizamos una paleta basada en azules profundos (`#020617`) y acentos en Turquesa/Cian (`#0ea5e9`) para transmitir **calma, claridad mental e innovación**, reduciendo el estrés típico del proceso de búsqueda laboral.

---

## ✨ Características Principales (Enterprise-Ready)

- 🧠 **Parseo Semántico (Google Gemini):** No buscamos palabras clave tontas. Nuestro motor extrae un JSON estructurado de tu CV entendiendo contexto, años de experiencia real y habilidades blandas/técnicas.
- 🌍 **Match Geográfico Inteligente:** Los salarios remotos varían por región. Nuestro sistema clasifica automáticamente los trabajos en "Tier 1", "Tier 2" o "Tier 3" comparándolos con tu país de residencia.
- 🔐 **Autenticación Frictionless (Supabase Auth):** Olvídate de contraseñas. Implementamos **Magic Links**. Solo pones tu correo, recibes un link mágico y estás dentro.
- 📊 **Dashboard y Retención:** Cada CV que subes se guarda en tu historial. Revisa tus progresos y los resultados de matches anteriores en un panel personal seguro.
- 🎨 **UI/UX Premium:** Interfaz limpia estilo *Glassmorphism*, 100% responsiva, modularizada bajo el Principio de Responsabilidad Única (SRP).

---

## 🛠️ Arquitectura y Ecosistema Técnico

Talent Radar no es un MVP monolítico; está diseñado para escalar masivamente.

- **Frontend:** Next.js 16 (App Router), React 19, CSS Modules (Modularizado componente a componente).
- **Backend & Auth:** Supabase (PostgreSQL para almacenamiento relacional seguro con RLS, Supabase Storage para PDFs, y Supabase Auth para Magic Links).
- **IA Engine:** Google Gemini (Usando `responseMimeType: 'application/json'` para outputs deterministas y estables).
- **Despliegue:** Vercel (Edge Functions y Serverless).

### Flujo de Datos del Ecosistema:
1. El usuario hace login vía **Magic Link**. Next.js Middleware (`src/middleware.ts`) crea una sesión segura en cookies.
2. Al arrastrar un PDF, va a `/api/upload-resume`.
3. El servidor sube el PDF crudo a **Supabase Storage**.
4. Se extrae el texto y se envía un Prompt de extracción de datos masivos a **Google Gemini**.
5. Gemini devuelve el perfil estructurado en JSON. Se guarda en la tabla `resume_parses`.
6. Finalmente, el servidor conecta con APIs de Empleos Remotos, cruza los datos de Gemini con las vacantes, y devuelve el "Match Rate" al frontend en tiempo real.

---

## 🚀 Cómo Empezar (Modo Desarrollador)

Sigue estos pasos para arrancar el radar en tu máquina local:

### 1. Clonar el repositorio
```bash
git clone https://github.com/YARE-CTRL/talent-match-mvp.git
cd talent-match-mvp
npm install
```

### 2. Configurar Variables de Entorno
Crea un archivo `.env.local` en la raíz del proyecto. Necesitarás tus claves de Supabase y Google Cloud.

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=tu_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_supabase_anon_key

# Google Gemini
GEMINI_API_KEY=tu_gemini_api_key
```

### 3. Encender el Servidor
```bash
npm run dev
```
Entra a [http://localhost:3000](http://localhost:3000) y que comience la magia.

---

## 🤝 Próximos Pasos en el Roadmap
- [ ] WebSockets/SSE para barras de carga en tiempo real (eliminando tiempos de espera Serverless).
- [ ] Base de datos propia de vacantes sincronizada mediante Cron Jobs.
- [ ] Búsqueda vectorial (pgvector) para matches instantáneos de milisegundos.

---

> Construido con orgullo para ayudar a la próxima generación de trabajadores remotos a encontrar su lugar en el mundo. 
