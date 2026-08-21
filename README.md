<div align="center">
  <img src="https://via.placeholder.com/150/020617/0ea5e9?text=LJ" alt="LumiJob Logo" width="120" height="120" />
  <h1>✨ LumiJob</h1>
  <p><strong>Iluminando tus oportunidades. El buscador inteligente impulsado por IA que arroja luz sobre tu próximo trabajo remoto ideal.</strong></p>
  <a href="https://lumijob.vercel.app">🌐 lumijob.vercel.app</a>
</div>

---

## 🌟 ¿Qué es LumiJob?

El mercado laboral remoto puede sentirse como un túnel oscuro: ofertas engañosas, filtros rotos y currículums que desaparecen sin dejar rastro. 

**LumiJob** nace con un mensaje positivo: tu talento merece ser visto. Hemos construido una plataforma que no solo busca trabajo, sino que **ilumina tu camino laboral**. 
1. **Tú** subes tu CV en PDF.
2. **Nuestra IA (Google Gemini)** lo lee con detenimiento, entendiendo tus verdaderas fortalezas, tu experiencia real y tu ubicación.
3. **LumiJob** arroja luz sobre las bases de datos globales y te muestra *únicamente* aquellas vacantes que brillan con tu perfil, organizadas inteligentemente por geografía (Local, Regional e Internacional).

Todo envuelto en una interfaz diseñada para transmitir **esperanza, claridad y confianza**. Hemos diseñado la plataforma con una paleta de colores profundos (`#020617`) contrastados con un **Cian luminoso y vibrante (`#0ea5e9`)** que reduce la fatiga visual y el estrés de buscar empleo.

---

## ✨ Características Principales

- 🧠 **Parseo Iluminado (Google Gemini):** Nuestro motor no busca palabras clave; entiende tu carrera. Extrae un perfil estructurado (JSON) evaluando el contexto y tus habilidades blandas/técnicas.
- 🌍 **Match Geográfico Inteligente:** Los salarios varían por región. LumiJob clasifica los trabajos en "Tier 1", "Tier 2" y "Tier 3" comparándolos con tu país de residencia.
- 🔐 **Acceso Mágico (Supabase Auth):** Olvídate de contraseñas oscuras. Pon tu correo, recibe un **Magic Link** en tu bandeja de entrada y entra al instante.
- 📊 **Historial Brillante (Dashboard):** Cada CV que analizas se guarda de forma segura. Revisa tus progresos y los matches en tu panel personal.
- 🎨 **UI/UX Premium:** Interfaz ultra-rápida, limpia y responsiva (Glassmorphism), modularizada bajo el Principio de Responsabilidad Única (SRP).

---

## 🛠️ Arquitectura y Ecosistema Técnico

- **Frontend:** Next.js 16 (App Router), React 19, CSS Modules.
- **Backend & Auth:** Supabase (Base de datos relacional PostgreSQL, Storage para PDFs y Auth para Magic Links).
- **IA Engine:** Google Gemini (Mapeo determinista en JSON para estructuras de datos perfectas).
- **Despliegue:** Vercel (Rápido, Serverless, Edge Functions).

### Flujo de Datos:
1. El usuario inicia sesión vía **Magic Link** (`src/middleware.ts` protege las rutas).
2. Sube su PDF a **Supabase Storage**.
3. El texto es extraído y enviado a **Google Gemini** bajo un prompt de alta precisión.
4. El perfil JSON se guarda en `resume_parses`.
5. LumiJob cruza el perfil con APIs de empleos y devuelve el "Match Rate" iluminando las mejores opciones.

---

## 🚀 Cómo Empezar (Modo Desarrollador)

### 1. Clonar el repositorio
```bash
git clone https://github.com/YARE-CTRL/talent-match-mvp.git
cd talent-match-mvp
npm install
```

### 2. Configurar Variables de Entorno
Crea un archivo `.env.local`:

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
Abre [http://localhost:3000](http://localhost:3000) y deja que comience la magia.

---

> Construido con orgullo para iluminar la carrera de la próxima generación de trabajadores remotos. 
