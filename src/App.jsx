import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  ExternalLink,
  Copy,
  Check,
  X,
  Trash2,
  MessageCircle,
  Calendar,
  Camera,
  Clock,
  FolderOpen,
  Video,
  Edit3,
  Save,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Circle,
  Send,
  User,
  CreditCard,
  Share2,
} from 'lucide-react';

// ==========================================
// 1. CONFIGURACIÓN DE FIREBASE
// ==========================================
const firebaseConfig = {
  apiKey: 'AIzaSyCUpPHZSLVDEp0DZHuhw7JLm1PZ0oe_-fg',
  authDomain: 'andrea-vlog-tracker.firebaseapp.com',
  projectId: 'andrea-vlog-tracker',
  storageBucket: 'andrea-vlog-tracker.firebasestorage.app',
  messagingSenderId: '52607162232',
  appId: '1:52607162232:web:4a074d42931cb00f1d9a8d',
  measurementId: 'G-LW9FR1LT34',
};

let app = null;
let auth = null;
let db = null;
try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (err) {
  console.warn('No se pudo inicializar Firebase, usando modo local:', err);
}

const appId = 'andrea-con-estilo';
const LOCAL_STORAGE_KEY = `andrea_vlogs_${appId}`;

// Opcional: coloca aquí el número de WhatsApp con código de país (sin + ni espacios, ej: '584121234567')
// Si se deja vacío (''), WhatsApp te dejará elegir el grupo o contacto directamente.
const WHATSAPP_PHONE = '';

// ==========================================
// 2. CONSTANTES, ESTADOS Y PLANTILLA
// ==========================================
const STATUSES = [
  { id: 'esperando_material', label: 'Esperando material', badge: 'bg-[#FFB6DD]/40 text-[#515151] border-[#FFB6DD]' },
  { id: 'material_recibido', label: 'Material recibido', badge: 'bg-[#FFB6DD]/70 text-[#515151] border-[#FF7BB6]' },
  { id: 'en_edicion', label: 'En edición', badge: 'bg-[#FF7BB6]/25 text-[#DB2849] border-[#FF7BB6]' },
  { id: 'en_revision', label: 'En revisión', badge: 'bg-[#FFF0F6] text-[#DB2849] border-[#DB2849]/40' },
  { id: 'cambios', label: 'Cambios solicitados', badge: 'bg-[#DB2849]/15 text-[#DB2849] border-[#DB2849]' },
  { id: 'listo', label: 'Listo para publicar', badge: 'bg-[#515151]/10 text-[#515151] border-[#515151]/40' },
  { id: 'publicado', label: 'Publicado', badge: 'bg-[#515151] text-white border-[#515151]' },
];

const CAMERA_OPTIONS = [
  { id: 'dji', label: 'DJI Pocket / Action' },
  { id: 'movil', label: 'Teléfono móvil' },
  { id: 'mixto', label: 'DJI + Móvil' },
  { id: 'camara', label: 'Cámara dedicada' },
];

const DEFAULT_CHECKLIST = [
  { id: 'chk-1', label: 'Título atractivo y SEO optimizado', done: false },
  { id: 'chk-2', label: 'Descripción con palabras clave y enlaces', done: false },
  { id: 'chk-3', label: 'Miniatura (thumbnail) en alta calidad', done: false },
  { id: 'chk-4', label: 'Etiquetas / tags y categoría asignada', done: false },
  { id: 'chk-5', label: 'Capítulos / marcas de tiempo listas', done: false },
  { id: 'chk-6', label: 'Pantallas finales y tarjetas configuradas', done: false },
];

const DEFAULT_TEMPLATE_FIELDS = [
  { id: 'idea', label: 'Idea principal del vlog', type: 'textarea', placeholder: '¿De qué trata este vlog y qué sensación quieres transmitir?' },
  { id: 'momentos', label: 'Momentos destacados / clips clave', type: 'textarea', placeholder: 'Ej: Minuto 12 cuando llegamos al café, reacción al unboxing...' },
  { id: 'duracion', label: 'Duración estimada', type: 'text', placeholder: 'Ej: 12 - 15 minutos' },
  { id: 'musica', label: 'Música / vibra deseada', type: 'text', placeholder: 'Ej: Lo-fi aesthetic, pop suave, upbeat...' },
  { id: 'referencias', label: 'Referencias o notas extra', type: 'textarea', placeholder: 'Enlaces de inspiración, textos en pantalla o detalles importantes' },
];

const SAMPLE_VLOGS = [
  {
    title: 'Vlog Semanal: Un día productivo + Café aesthetic',
    driveUrl: 'https://drive.google.com/',
    camera: 'dji',
    status: 'en_edicion',
    dueDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
    draftUrl: '',
    publishedUrl: '',
    customFields: {
      idea: 'Mostrar mi rutina real de mañana, trabajo creativo y una visita a una cafetería nueva.',
      momentos: 'Toma del latte art, charla frente a cámara sobre organización semanal.',
      duracion: '10 - 12 minutos',
      musica: 'Indie chill / acústico suave',
      referencias: 'Estilo dinámico con transiciones limpias y subtítulos en puntos clave.',
    },
    checklist: DEFAULT_CHECKLIST.map((c, idx) => ({ ...c, done: idx < 2 })),
    comments: [
      {
        id: 'c1',
        author: 'Andrea',
        timestamp: '02:14',
        text: 'Me encantaría mantener la risa del inicio como gancho.',
        createdAt: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// ==========================================
// 3. UTILIDADES
// ==========================================
const getStatusMeta = (statusId) =>
  STATUSES.find((s) => s.id === statusId) || STATUSES[0];

const getCameraLabel = (camId) =>
  CAMERA_OPTIONS.find((c) => c.id === camId)?.label || camId || 'Sin especificar';

const formatDate = (iso) => {
  if (!iso) return 'Sin fecha';
  try {
    const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
  } catch {
    return iso;
  }
};

const loadLocalVlogs = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveLocalVlogs = (items) => {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
};

const openWhatsAppMessage = (message, customPhone = WHATSAPP_PHONE) => {
  const encoded = encodeURIComponent(message);
  const url = customPhone
    ? `https://wa.me/${customPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

const openWhatsAppVlogUpdate = (vlog) => {
  const statusLabel = getStatusMeta(vlog.status).label;
  const link = vlog.publishedUrl || vlog.draftUrl || vlog.driveUrl || window.location.href;
  const message =
    `💖 *Actualización de Vlog • Andrea Con Estilo*\n\n` +
    `🎬 *Video:* ${vlog.title}\n` +
    `📌 *Fase actual:* ${statusLabel}\n` +
    `🔗 *Enlace:* ${link}\n\n` +
    `📲 Revisa los detalles en el Portal: ${window.location.href}`;
  openWhatsAppMessage(message);
};

// ==========================================
// 4. LOGOS SVG (BRANDING ANDREA CON ESTILO)
// ==========================================
const AndreaWordmark = ({ className = 'h-12' }) => (
  <svg viewBox="0 0 360 95" className={className} aria-label="andrea con estilo">
    <text
      x="180"
      y="40"
      textAnchor="middle"
      fill="#DB2849"
      style={{ fontFamily: "'DM Serif Display', 'Playfair Display', Georgia, serif", fontSize: '42px', fontWeight: 700, letterSpacing: '-0.02em' }}
    >
      andrea
    </text>
    <text
      x="180"
      y="82"
      textAnchor="middle"
      fill="#DB2849"
      style={{ fontFamily: "'DM Serif Display', 'Playfair Display', Georgia, serif", fontSize: '42px', fontWeight: 700, letterSpacing: '-0.02em' }}
    >
      c<tspan fill="#FF7BB6">♥</tspan>n estilo
    </text>
  </svg>
);

const AndreaMonogram = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 80 64" className={className} aria-label="Andrea monograma">
    <path
      d="M16 48 C16 48 4 38 4 29 C4 24 8 20 12.5 20 C15.2 20 17.5 21.5 18.5 23.5 C19.5 21.5 21.8 20 24.5 20 C29 20 33 24 33 29 C33 38 21 48 21 48 Z"
      fill="#DB2849"
      transform="translate(-1, 2) scale(0.95)"
    />
    <text
      x="34"
      y="52"
      fill="#DB2849"
      style={{ fontFamily: "'DM Serif Display', 'Playfair Display', Georgia, serif", fontSize: '58px', fontWeight: 700 }}
    >
      a
    </text>
  </svg>
);

// ==========================================
// 5. COMPONENTE PRINCIPAL
// ==========================================
export default function AndreaVlogTracker() {
  const [user, setUser] = useState(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [vlogs, setVlogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('board'); // 'board' | 'portal'
  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedVlogId, setSelectedVlogId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const [showPayBanner, setShowPayBanner] = useState(true);

  // Plantilla editable del Portal
  const [templateFields, setTemplateFields] = useState(DEFAULT_TEMPLATE_FIELDS);
  const [editingTemplate, setEditingTemplate] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState('');

  // Formulario de creación / Portal
  const [formTitle, setFormTitle] = useState('');
  const [formDriveUrl, setFormDriveUrl] = useState('');
  const [formCamera, setFormCamera] = useState('dji');
  const [formDueDate, setFormDueDate] = useState('');
  const [formCustomValues, setFormCustomValues] = useState({});

  // Comentarios en modal de detalle
  const [commentAuthor, setCommentAuthor] = useState('Estudio Soko');
  const [commentTimestamp, setCommentTimestamp] = useState('');
  const [commentText, setCommentText] = useState('');

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  // Inyección de Google Fonts del branding
  useEffect(() => {
    const id = 'andrea-branding-fonts';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Special+Elite&family=Courier+Prime:wght@400;700&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  // Autenticación Firebase (si está disponible)
  useEffect(() => {
    if (!auth) {
      setVlogs(loadLocalVlogs());
      setLoading(false);
      return;
    }
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err) {
        console.warn('Auth anónimo no disponible, usando modo local:', err);
        setVlogs(loadLocalVlogs());
        setLoading(false);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setCloudReady(Boolean(u));
    });
    return () => unsub();
  }, []);

  // Suscripción en tiempo real a Firestore
  useEffect(() => {
    if (!db || !user) return;
    const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'andrea_vlogs');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
        setVlogs(items);
        saveLocalVlogs(items);
        setLoading(false);
      },
      (err) => {
        console.warn('Error leyendo Firestore, usando respaldo local:', err);
        setVlogs(loadLocalVlogs());
        setCloudReady(false);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [user]);

  const selectedVlog = useMemo(
    () => vlogs.find((v) => v.id === selectedVlogId) || null,
    [vlogs, selectedVlogId]
  );

  // Banner dinámico de fecha de pago (día 27 de cada mes)
  const paymentBannerInfo = useMemo(() => {
    const today = new Date();
    const day = today.getDate();
    if (day === 27) {
      return {
        mode: 'today',
        title: 'Hoy es día de pago (27 del mes)',
        subtitle: 'Recuerda confirmar la mensualidad de edición con Estudio Soko.',
        containerClass: 'bg-[#DB2849] text-white border-[#DB2849]',
        btnClass: 'bg-white text-[#DB2849] hover:bg-[#FFB6DD]/30',
      };
    }
    const target =
      day < 27
        ? new Date(today.getFullYear(), today.getMonth(), 27)
        : new Date(today.getFullYear(), today.getMonth() + 1, 27);
    const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
    if (diffDays <= 3) {
      return {
        mode: 'soon',
        title: `Faltan ${diffDays} ${diffDays === 1 ? 'día' : 'días'} para la fecha de pago (27)`,
        subtitle: 'Estudio Soko • Recordatorio amigable de mensualidad.',
        containerClass: 'bg-[#FF7BB6] text-white border-[#FF7BB6]',
        btnClass: 'bg-white text-[#DB2849] hover:bg-[#FFF0F6]',
      };
    }
    return {
      mode: 'normal',
      title: `Próxima fecha de pago: 27 del mes (faltan ${diffDays} días)`,
      subtitle: 'Seguimiento mensual de Andrea Con Estilo • Estudio Soko',
      containerClass: 'bg-[#FFB6DD]/45 text-[#515151] border-[#FF7BB6]/60',
      btnClass: 'bg-[#DB2849] text-white hover:bg-[#b81e3b]',
    };
  }, []);

  // Filtros y estadísticas
  const filteredVlogs = useMemo(() => {
    return vlogs.filter((v) => {
      const matchStatus = statusFilter === 'all' || v.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        (v.title || '').toLowerCase().includes(q) ||
        Object.values(v.customFields || {})
          .join(' ')
          .toLowerCase()
          .includes(q);
      return matchStatus && matchSearch;
    });
  }, [vlogs, statusFilter, searchQuery]);

  const stats = useMemo(
    () => ({
      total: vlogs.length,
      waiting: vlogs.filter((v) => v.status === 'esperando_material').length,
      editing: vlogs.filter((v) => ['en_edicion', 'en_revision', 'cambios'].includes(v.status)).length,
      published: vlogs.filter((v) => v.status === 'publicado').length,
    }),
    [vlogs]
  );

  // ==========================================
  // 6. OPERACIONES CRUD
  // ==========================================
  const handleCreateVlog = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      showToast('Escribe un título para el vlog', 'error');
      return;
    }

    const newVlog = {
      title: formTitle.trim(),
      driveUrl: formDriveUrl.trim(),
      camera: formCamera,
      status: 'esperando_material',
      dueDate: formDueDate,
      draftUrl: '',
      publishedUrl: '',
      customFields: { ...formCustomValues },
      checklist: DEFAULT_CHECKLIST.map((c) => ({ ...c, done: false })),
      comments: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      if (db && cloudReady) {
        const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'andrea_vlogs');
        await addDoc(colRef, newVlog);
      } else {
        const updated = [{ id: `local-${Date.now()}`, ...newVlog }, ...vlogs];
        setVlogs(updated);
        saveLocalVlogs(updated);
      }
      setFormTitle('');
      setFormDriveUrl('');
      setFormDueDate('');
      setFormCustomValues({});
      setActiveTab('board');
      showToast('Vlog registrado en «Esperando material»');
    } catch (err) {
      console.error(err);
      showToast('No se pudo guardar el vlog', 'error');
    }
  };

  const handleUpdateVlog = async (vlogId, patch) => {
    const payload = { ...patch, updatedAt: new Date().toISOString() };
    try {
      if (db && cloudReady && !String(vlogId).startsWith('local-')) {
        const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'andrea_vlogs', vlogId);
        await updateDoc(docRef, payload);
      } else {
        const updated = vlogs.map((v) => (v.id === vlogId ? { ...v, ...payload } : v));
        setVlogs(updated);
        saveLocalVlogs(updated);
      }
    } catch (err) {
      console.error(err);
      showToast('Error actualizando el vlog', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (db && cloudReady && !String(deleteTarget.id).startsWith('local-')) {
        const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'andrea_vlogs', deleteTarget.id);
        await deleteDoc(docRef);
      } else {
        const updated = vlogs.filter((v) => v.id !== deleteTarget.id);
        setVlogs(updated);
        saveLocalVlogs(updated);
      }
      if (selectedVlogId === deleteTarget.id) setSelectedVlogId(null);
      setDeleteTarget(null);
      showToast('Vlog eliminado');
    } catch (err) {
      console.error(err);
      showToast('No se pudo eliminar', 'error');
    }
  };

  const handleLoadSamples = async () => {
    try {
      if (db && cloudReady) {
        const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'andrea_vlogs');
        for (const sample of SAMPLE_VLOGS) {
          await addDoc(colRef, sample);
        }
      } else {
        const localSamples = SAMPLE_VLOGS.map((s, i) => ({ id: `local-sample-${Date.now()}-${i}`, ...s }));
        const updated = [...localSamples, ...vlogs];
        setVlogs(updated);
        saveLocalVlogs(updated);
      }
      showToast('Ejemplo cargado en el tablero');
    } catch (err) {
      console.error(err);
      showToast('Error al cargar ejemplos', 'error');
    }
  };

  const handleCopySummary = () => {
    const lines = [
      '💖 Resumen • Andrea Con Estilo Tracker',
      `🔗 Portal: ${window.location.href}`,
      `📊 Total vlogs: ${stats.total} | Esperando material: ${stats.waiting} | En proceso: ${stats.editing} | Publicados: ${stats.published}`,
      '',
      ...vlogs.slice(0, 5).map((v) => `• ${v.title} — ${getStatusMeta(v.status).label}`),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    showToast('Resumen copiado al portapapeles');
  };

  const handleCopyTemplate = () => {
    const lines = [
      `🎬 Título: ${formTitle || '(Pendiente)'}`,
      `📁 Drive: ${formDriveUrl || '(Pendiente)'}`,
      `📷 Cámara: ${getCameraLabel(formCamera)}`,
      `📅 Fecha objetivo: ${formDueDate || '(Pendiente)'}`,
      '',
      ...templateFields.map((f) => `• ${f.label}: ${formCustomValues[f.id] || '(Sin llenar)'}`),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    showToast('Plantilla copiada lista para WhatsApp');
  };

  const handleAddTemplateField = () => {
    if (!newFieldLabel.trim()) return;
    const id = `custom_${Date.now()}`;
    setTemplateFields((prev) => [
      ...prev,
      { id, label: newFieldLabel.trim(), type: 'textarea', placeholder: 'Escribe aquí...' },
    ]);
    setNewFieldLabel('');
  };

  const handleRenameTemplateField = (id, label) => {
    setTemplateFields((prev) => prev.map((f) => (f.id === id ? { ...f, label } : f)));
  };

  const handleRemoveTemplateField = (id) => {
    setTemplateFields((prev) => prev.filter((f) => f.id !== id));
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!selectedVlog || !commentText.trim()) return;
    const nextComments = [
      ...(selectedVlog.comments || []),
      {
        id: `c-${Date.now()}`,
        author: commentAuthor,
        timestamp: commentTimestamp.trim(),
        text: commentText.trim(),
        createdAt: new Date().toISOString(),
      },
    ];
    await handleUpdateVlog(selectedVlog.id, { comments: nextComments });
    setCommentText('');
    setCommentTimestamp('');
  };

  const toggleChecklistItem = async (itemId) => {
    if (!selectedVlog) return;
    const nextChecklist = (selectedVlog.checklist || DEFAULT_CHECKLIST).map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    await handleUpdateVlog(selectedVlog.id, { checklist: nextChecklist });
  };

  // Estilo de cuaderno rayado
  const notebookBgStyle = {
    backgroundColor: '#FFF9FC',
    backgroundImage:
      'linear-gradient(90deg, transparent 42px, #FFB6DD 42px, #FFB6DD 44px, transparent 44px, transparent 48px, #FFB6DD 48px, #FFB6DD 50px, transparent 50px), repeating-linear-gradient(to bottom, transparent, transparent 31px, #FFB6DD44 31px, #FFB6DD44 32px)',
    fontFamily: "'Courier Prime', 'Special Elite', monospace",
  };

  return (
    <div className="min-h-screen text-[#515151] pb-16" style={notebookBgStyle}>
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-5 py-3 rounded-2xl shadow-lg border text-sm font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-[#DB2849] text-white border-[#DB2849]'
              : 'bg-[#515151] text-white border-[#515151]'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <Check className="w-4 h-4" />}
          {toast.message}
        </div>
      )}

      {/* Banner de fecha de pago (27 de cada mes) */}
      {showPayBanner && (
        <div className={`border-b px-4 py-2.5 ${paymentBannerInfo.containerClass}`}>
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm">
              <CreditCard className="w-4 h-4 shrink-0" />
              <div>
                <span className="font-bold">{paymentBannerInfo.title}</span>
                <span className="hidden sm:inline opacity-90"> — {paymentBannerInfo.subtitle}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  openWhatsAppMessage(
                    `Hola 💖 Recordatorio amigable: ${paymentBannerInfo.title}. ¡Gracias por confiar en Estudio Soko!`
                  )
                }
                className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${paymentBannerInfo.btnClass}`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Avisar por WhatsApp
              </button>
              <button
                type="button"
                onClick={() => setShowPayBanner(false)}
                className="p-1 rounded-full hover:bg-black/10 transition cursor-pointer"
                aria-label="Ocultar recordatorio de pago"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cabecera */}
      <header className="bg-white/90 backdrop-blur-md border-b-2 border-[#FFB6DD] sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-4">
            <AndreaMonogram className="w-11 h-11 shrink-0" />
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <span
                  className="text-2xl sm:text-3xl font-bold text-[#DB2849] leading-none"
                  style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                >
                  andrea c<span className="text-[#FF7BB6]">♥</span>n estilo
                </span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${
                    cloudReady
                      ? 'bg-[#FFB6DD]/40 text-[#DB2849] border-[#FF7BB6]'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {cloudReady ? 'Nube activa' : 'Modo local'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#515151]/80 mt-1">
                ESTUDIO SOKO · Tracker de Vlogs (@AndreaConestilo1)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className={`px-4 py-2.5 rounded-full text-sm font-bold border transition cursor-pointer ${
                activeTab === 'board'
                  ? 'bg-[#DB2849] text-white border-[#DB2849] shadow-sm'
                  : 'bg-white text-[#515151] border-[#FFB6DD] hover:border-[#DB2849]'
              }`}
            >
              Tablero
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('portal')}
              className={`px-4 py-2.5 rounded-full text-sm font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'portal'
                  ? 'bg-[#DB2849] text-white border-[#DB2849] shadow-sm'
                  : 'bg-white text-[#515151] border-[#FFB6DD] hover:border-[#DB2849]'
              }`}
            >
              <Plus className="w-4 h-4" />
              Portal / Nuevo Vlog
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="px-4 py-2.5 rounded-full text-sm font-bold bg-[#FFB6DD]/40 text-[#DB2849] border border-[#FF7BB6] hover:bg-[#FFB6DD]/70 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Copiar resumen
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'board' ? (
          <>
            {/* Contadores */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {[
                { label: 'Total de vlogs', value: stats.total, color: 'text-[#515151]' },
                { label: 'Esperando material', value: stats.waiting, color: 'text-[#DB2849]' },
                { label: 'En edición / revisión', value: stats.editing, color: 'text-[#FF7BB6]' },
                { label: 'Publicados', value: stats.published, color: 'text-[#515151]' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white/95 rounded-2xl border-2 border-[#FFB6DD] p-5 shadow-sm"
                >
                  <p className="text-xs sm:text-sm text-[#515151]/80 uppercase tracking-wide">
                    {stat.label}
                  </p>
                  <p
                    className={`text-3xl sm:text-4xl font-bold mt-1 ${stat.color}`}
                    style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                  >
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Barra de búsqueda, filtro y selector Kanban / Lista */}
            <div className="bg-white/95 rounded-2xl border-2 border-[#FFB6DD] p-4 mb-8 shadow-sm flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
              <div className="flex flex-col sm:flex-row gap-3 flex-1">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#DB2849] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por título o notas..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-sm focus:outline-none focus:border-[#DB2849]"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-sm focus:outline-none focus:border-[#DB2849]"
                >
                  <option value="all">Todos los estados</option>
                  {STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center bg-[#FFF9FC] p-1 rounded-xl border border-[#FFB6DD] self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('kanban')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    viewMode === 'kanban'
                      ? 'bg-[#DB2849] text-white'
                      : 'text-[#515151] hover:bg-[#FFB6DD]/30'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                  Kanban
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-[#DB2849] text-white'
                      : 'text-[#515151] hover:bg-[#FFB6DD]/30'
                  }`}
                >
                  <List className="w-4 h-4" />
                  Lista
                </button>
              </div>
            </div>

            {loading ? (
              <div className="bg-white/90 rounded-2xl border-2 border-[#FFB6DD] p-12 text-center">
                <p className="text-base text-[#DB2849] font-bold">Cargando vlogs de Andrea...</p>
              </div>
            ) : vlogs.length === 0 ? (
              <div className="bg-white/95 rounded-3xl border-2 border-[#FFB6DD] p-12 text-center shadow-sm">
                <AndreaWordmark className="h-16 mx-auto mb-4" />
                <h2
                  className="text-2xl font-bold text-[#515151] mb-2"
                  style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                >
                  Aún no hay vlogs registrados
                </h2>
                <p className="text-sm sm:text-base text-[#515151]/80 max-w-md mx-auto mb-6">
                  Comienza creando el primer vlog con el enlace de Google Drive para que Andrea suba el material y complete su plantilla.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('portal')}
                    className="px-6 py-3 rounded-full bg-[#DB2849] text-white font-bold text-sm hover:bg-[#b81e3b] flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Crear primer vlog
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSamples}
                    className="px-6 py-3 rounded-full bg-[#FFB6DD]/50 text-[#DB2849] border border-[#FF7BB6] font-bold text-sm hover:bg-[#FFB6DD]/80 flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Cargar vlog de ejemplo
                  </button>
                </div>
              </div>
            ) : viewMode === 'kanban' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {STATUSES.filter((s) => statusFilter === 'all' || statusFilter === s.id).map((col) => {
                  const colVlogs = filteredVlogs.filter((v) => v.status === col.id);
                  return (
                    <div
                      key={col.id}
                      className="bg-white/90 rounded-2xl border-2 border-[#FFB6DD] p-4 flex flex-col gap-3 shadow-sm"
                    >
                      <div className="flex items-center justify-between border-b border-[#FFB6DD]/60 pb-2.5">
                        <h3 className="font-bold text-sm text-[#515151]">{col.label}</h3>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FFB6DD]/50 text-[#DB2849]">
                          {colVlogs.length}
                        </span>
                      </div>
                      {colVlogs.length === 0 ? (
                        <p className="text-xs text-[#515151]/60 py-6 text-center italic">
                          Sin videos en esta fase
                        </p>
                      ) : (
                        colVlogs.map((vlog) => {
                          const doneCount = (vlog.checklist || []).filter((c) => c.done).length;
                          const totalChk = (vlog.checklist || DEFAULT_CHECKLIST).length;
                          return (
                            <article
                              key={vlog.id}
                              className="bg-[#FFF9FC] rounded-xl border border-[#FFB6DD] p-4 hover:border-[#DB2849] transition flex flex-col gap-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedVlogId(vlog.id)}
                                  className="text-left font-bold text-base text-[#515151] hover:text-[#DB2849] leading-snug cursor-pointer"
                                  style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                                >
                                  {vlog.title}
                                </button>
                                <AndreaMonogram className="w-6 h-6 shrink-0" />
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#FFB6DD] text-[#515151]">
                                  <Camera className="w-3 h-3 text-[#DB2849]" />
                                  {getCameraLabel(vlog.camera)}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#FFB6DD] text-[#515151]">
                                  <Calendar className="w-3 h-3 text-[#DB2849]" />
                                  {formatDate(vlog.dueDate)}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#FFB6DD] text-[#DB2849]">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {doneCount}/{totalChk}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 pt-1">
                                {vlog.driveUrl && (
                                  <a
                                    href={vlog.driveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#FFB6DD] text-xs font-bold text-[#515151] hover:border-[#DB2849] inline-flex items-center gap-1"
                                  >
                                    <FolderOpen className="w-3.5 h-3.5 text-[#DB2849]" />
                                    Drive
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openWhatsAppVlogUpdate(vlog)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#25D366]/15 border border-[#25D366]/40 text-xs font-bold text-[#128C7E] hover:bg-[#25D366]/25 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  WhatsApp
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedVlogId(vlog.id)}
                                  className="ml-auto px-2.5 py-1.5 rounded-lg bg-[#DB2849] text-white text-xs font-bold hover:bg-[#b81e3b] cursor-pointer"
                                >
                                  Abrir
                                </button>
                              </div>
                            </article>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Vista de Lista */
              <div className="bg-white/95 rounded-2xl border-2 border-[#FFB6DD] overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FFB6DD]/30 border-b border-[#FFB6DD] text-xs uppercase text-[#515151]">
                        <th className="py-3.5 px-4">Vlog</th>
                        <th className="py-3.5 px-4">Estado</th>
                        <th className="py-3.5 px-4">Cámara</th>
                        <th className="py-3.5 px-4">Fecha</th>
                        <th className="py-3.5 px-4">SEO</th>
                        <th className="py-3.5 px-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FFB6DD]/40 text-sm">
                      {filteredVlogs.map((vlog) => {
                        const statusMeta = getStatusMeta(vlog.status);
                        const doneCount = (vlog.checklist || []).filter((c) => c.done).length;
                        const totalChk = (vlog.checklist || DEFAULT_CHECKLIST).length;
                        return (
                          <tr key={vlog.id} className="hover:bg-[#FFF9FC]">
                            <td className="py-3.5 px-4 font-bold text-[#515151]">
                              <button
                                type="button"
                                onClick={() => setSelectedVlogId(vlog.id)}
                                className="hover:text-[#DB2849] text-left cursor-pointer"
                              >
                                {vlog.title}
                              </button>
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                value={vlog.status}
                                onChange={(e) => handleUpdateVlog(vlog.id, { status: e.target.value })}
                                className={`text-xs font-bold px-2.5 py-1.5 rounded-full border cursor-pointer ${statusMeta.badge}`}
                              >
                                {STATUSES.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-xs">{getCameraLabel(vlog.camera)}</td>
                            <td className="py-3.5 px-4 text-xs">{formatDate(vlog.dueDate)}</td>
                            <td className="py-3.5 px-4 text-xs font-bold text-[#DB2849]">
                              {doneCount}/{totalChk}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {vlog.driveUrl && (
                                  <a
                                    href={vlog.driveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-2 rounded-lg bg-[#FFF9FC] border border-[#FFB6DD] text-[#DB2849] hover:border-[#DB2849]"
                                    title="Abrir Google Drive"
                                  >
                                    <FolderOpen className="w-4 h-4" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openWhatsAppVlogUpdate(vlog)}
                                  className="p-2 rounded-lg bg-[#25D366]/15 border border-[#25D366]/40 text-[#128C7E] hover:bg-[#25D366]/25 cursor-pointer"
                                  title="Avisar por WhatsApp"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedVlogId(vlog.id)}
                                  className="px-3 py-1.5 rounded-lg bg-[#DB2849] text-white text-xs font-bold hover:bg-[#b81e3b] cursor-pointer"
                                >
                                  Detalle
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : (
          /* Portal de Andrea / Nueva Solicitud con Plantilla Editable */
          <div className="max-w-3xl mx-auto bg-white/95 rounded-3xl border-2 border-[#FFB6DD] p-6 sm:p-8 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#FFB6DD] pb-5 mb-6">
              <div>
                <h2
                  className="text-3xl font-bold text-[#DB2849]"
                  style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                >
                  Portal de Solicitud &amp; Plantilla
                </h2>
                <p className="text-sm text-[#515151]/80 mt-1">
                  Paso 1: Estudio Soko coloca el enlace del Drive · Paso 2: Andrea llena la plantilla aquí.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTemplate((v) => !v)}
                className={`px-4 py-2 rounded-full text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                  editingTemplate
                    ? 'bg-[#515151] text-white border-[#515151]'
                    : 'bg-[#FFF9FC] text-[#DB2849] border-[#FF7BB6] hover:bg-[#FFB6DD]/30'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                {editingTemplate ? 'Terminar edición' : 'Editar plantilla'}
              </button>
            </div>

            <form onSubmit={handleCreateVlog} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-[#515151] mb-1.5">
                    Título del vlog *
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Ej: Mi semana organizando mi espacio creativo"
                    className="w-full px-4 py-3 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-base focus:outline-none focus:border-[#DB2849]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-[#515151] mb-1.5">
                    Enlace de Google Drive (Estudio Soko)
                  </label>
                  <input
                    type="url"
                    value={formDriveUrl}
                    onChange={(e) => setFormDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full px-4 py-3 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-sm focus:outline-none focus:border-[#DB2849]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#515151] mb-1.5">
                    Cámara utilizada
                  </label>
                  <select
                    value={formCamera}
                    onChange={(e) => setFormCamera(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-sm focus:outline-none focus:border-[#DB2849]"
                  >
                    {CAMERA_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#515151] mb-1.5">
                    Fecha objetivo de publicación
                  </label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-sm focus:outline-none focus:border-[#DB2849]"
                  />
                </div>
              </div>

              <div className="border-t border-[#FFB6DD]/70 pt-5 space-y-4">
                <p className="text-xs uppercase font-bold text-[#DB2849] tracking-wider">
                  Plantilla de briefing (editable por Andrea)
                </p>

                {templateFields.map((field) => (
                  <div key={field.id} className="bg-[#FFF9FC] rounded-2xl border border-[#FFB6DD] p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      {editingTemplate ? (
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => handleRenameTemplateField(field.id, e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#FF7BB6] bg-white text-sm font-bold"
                        />
                      ) : (
                        <label className="text-sm font-bold text-[#515151]">{field.label}</label>
                      )}
                      {editingTemplate && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTemplateField(field.id)}
                          className="p-1.5 rounded-lg text-[#DB2849] hover:bg-[#FFB6DD]/40 cursor-pointer"
                          title="Eliminar campo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {field.type === 'textarea' ? (
                      <textarea
                        rows={2}
                        value={formCustomValues[field.id] || ''}
                        onChange={(e) =>
                          setFormCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        placeholder={field.placeholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#FFB6DD] bg-white text-sm focus:outline-none focus:border-[#DB2849]"
                      />
                    ) : (
                      <input
                        type="text"
                        value={formCustomValues[field.id] || ''}
                        onChange={(e) =>
                          setFormCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        placeholder={field.placeholder}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#FFB6DD] bg-white text-sm focus:outline-none focus:border-[#DB2849]"
                      />
                    )}
                  </div>
                ))}

                {editingTemplate && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newFieldLabel}
                      onChange={(e) => setNewFieldLabel(e.target.value)}
                      placeholder="Nombre del nuevo campo personalizado..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-[#FF7BB6] bg-white text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleAddTemplateField}
                      className="px-4 py-2.5 rounded-xl bg-[#DB2849] text-white text-sm font-bold hover:bg-[#b81e3b] cursor-pointer"
                    >
                      + Agregar
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#FFB6DD]">
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="px-5 py-3 rounded-full bg-[#FFB6DD]/40 text-[#DB2849] border border-[#FF7BB6] font-bold text-sm flex items-center gap-2 hover:bg-[#FFB6DD]/70 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  Copiar plantilla
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 rounded-full bg-[#DB2849] text-white font-bold text-sm flex items-center gap-2 hover:bg-[#b81e3b] shadow-sm cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Registrar vlog
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* Modal de detalle del Vlog */}
      {selectedVlog && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border-2 border-[#FFB6DD] max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-xl space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#FFB6DD] pb-4">
              <div>
                <h3
                  className="text-2xl sm:text-3xl font-bold text-[#DB2849]"
                  style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
                >
                  {selectedVlog.title}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <select
                    value={selectedVlog.status}
                    onChange={(e) => handleUpdateVlog(selectedVlog.id, { status: e.target.value })}
                    className={`text-xs font-bold px-3 py-1.5 rounded-full border cursor-pointer ${
                      getStatusMeta(selectedVlog.status).badge
                    }`}
                  >
                    {STATUSES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => openWhatsAppVlogUpdate(selectedVlog)}
                    className="px-3 py-1.5 rounded-full bg-[#25D366]/15 border border-[#25D366]/40 text-xs font-bold text-[#128C7E] inline-flex items-center gap-1.5 hover:bg-[#25D366]/25 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Avisar por WhatsApp
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVlogId(null)}
                className="p-2 rounded-full hover:bg-[#FFB6DD]/40 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Enlaces */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-[#515151] block mb-1">Google Drive</label>
                <input
                  type="url"
                  defaultValue={selectedVlog.driveUrl || ''}
                  onBlur={(e) => handleUpdateVlog(selectedVlog.id, { driveUrl: e.target.value })}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#515151] block mb-1">Enlace borrador</label>
                <input
                  type="url"
                  defaultValue={selectedVlog.draftUrl || ''}
                  onBlur={(e) => handleUpdateVlog(selectedVlog.id, { draftUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#515151] block mb-1">Video publicado</label>
                <input
                  type="url"
                  defaultValue={selectedVlog.publishedUrl || ''}
                  onBlur={(e) => handleUpdateVlog(selectedVlog.id, { publishedUrl: e.target.value })}
                  placeholder="https://youtube.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-xs"
                />
              </div>
            </div>

            {/* Briefing / Plantilla */}
            {selectedVlog.customFields && Object.keys(selectedVlog.customFields).length > 0 && (
              <div className="bg-[#FFF9FC] rounded-2xl border border-[#FFB6DD] p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase text-[#DB2849] tracking-wider">
                  Briefing del vlog
                </h4>
                {Object.entries(selectedVlog.customFields).map(([key, val]) => {
                  const fieldDef = templateFields.find((f) => f.id === key);
                  return (
                    <div key={key} className="text-sm">
                      <span className="font-bold text-[#515151]">{fieldDef?.label || key}:</span>{' '}
                      <span className="text-[#515151]/85">{val || '—'}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Checklist YouTube / SEO (6 pasos) */}
            <div>
              <h4 className="text-sm font-bold text-[#515151] flex items-center gap-2 mb-3">
                <Video className="w-4 h-4 text-[#DB2849]" />
                Checklist de YouTube / SEO
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(selectedVlog.checklist || DEFAULT_CHECKLIST).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleChecklistItem(item.id)}
                    className={`flex items-center gap-2.5 text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      item.done
                        ? 'bg-[#FFB6DD]/35 border-[#FF7BB6] text-[#DB2849] line-through'
                        : 'bg-white border-[#FFB6DD] text-[#515151] hover:border-[#DB2849]'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-[#DB2849]" />
                    ) : (
                      <Circle className="w-4 h-4 shrink-0 text-[#FF7BB6]" />
                    )}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Comentarios con marca de tiempo */}
            <div className="border-t border-[#FFB6DD] pt-5 space-y-4">
              <h4 className="text-sm font-bold text-[#515151] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#DB2849]" />
                Comentarios y correcciones con marca de tiempo
              </h4>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(selectedVlog.comments || []).length === 0 ? (
                  <p className="text-xs text-[#515151]/60 italic">No hay comentarios aún.</p>
                ) : (
                  (selectedVlog.comments || []).map((c) => (
                    <div
                      key={c.id}
                      className="bg-[#FFF9FC] rounded-xl border border-[#FFB6DD] px-4 py-2.5 text-sm"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-[#DB2849] inline-flex items-center gap-1">
                          <User className="w-3 h-3" /> {c.author}
                        </span>
                        {c.timestamp && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFB6DD]/50 font-bold text-[#515151]">
                            {c.timestamp}
                          </span>
                        )}
                      </div>
                      <p className="text-[#515151]">{c.text}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddComment} className="flex flex-col sm:flex-row gap-2">
                <select
                  value={commentAuthor}
                  onChange={(e) => setCommentAuthor(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-xs font-bold"
                >
                  <option value="Estudio Soko">Estudio Soko</option>
                  <option value="Andrea">Andrea</option>
                </select>
                <input
                  type="text"
                  value={commentTimestamp}
                  onChange={(e) => setCommentTimestamp(e.target.value)}
                  placeholder="Min (ej 03:25)"
                  className="sm:w-28 px-3 py-2 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-xs"
                />
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Escribe una nota o cambio..."
                  className="flex-1 px-3 py-2 rounded-xl border border-[#FFB6DD] bg-[#FFF9FC] text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#DB2849] text-white text-xs font-bold hover:bg-[#b81e3b] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Enviar
                </button>
              </form>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-[#FFB6DD]">
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedVlog)}
                className="px-4 py-2 rounded-full text-xs font-bold text-[#DB2849] hover:bg-[#DB2849]/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Eliminar vlog
              </button>
              <button
                type="button"
                onClick={() => setSelectedVlogId(null)}
                className="px-5 py-2 rounded-full bg-[#515151] text-white text-xs font-bold hover:bg-[#3d3d3d] cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación de eliminación */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border-2 border-[#DB2849] max-w-sm w-full p-6 shadow-xl">
            <h4
              className="text-xl font-bold text-[#DB2849] mb-2"
              style={{ fontFamily: "'DM Serif Display', Georgia, serif" }}
            >
              ¿Eliminar este vlog?
            </h4>
            <p className="text-sm text-[#515151]/85 mb-5">
              Se eliminará <strong>{deleteTarget.title}</strong> de forma permanente.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-full border border-[#FFB6DD] text-xs font-bold text-[#515151] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-full bg-[#DB2849] text-white text-xs font-bold hover:bg-[#b81e3b] cursor-pointer"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}