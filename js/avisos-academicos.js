import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
    import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
    import {
      initializeFirestore,
      persistentLocalCache,
      persistentMultipleTabManager,
      collection,
      doc,
      getDoc,
      setDoc,
      deleteDoc,
      onSnapshot,
      query,
      limit,
      serverTimestamp
    } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

    const FIREBASE_CONFIG = {
      apiKey: "AIzaSyCZYmxKIiXXYb-iAm7o-jiPbJ9RX1e3VBg",
      authDomain: "portalsaeutepsa.firebaseapp.com",
      projectId: "portalsaeutepsa",
      storageBucket: "portalsaeutepsa.firebasestorage.app",
      messagingSenderId: "448731681018",
      appId: "1:448731681018:web:42b72099bfa63eddda3943"
    };
    // El proyecto cambió, pero los documentos migrados conservan este namespace.
    const appId = 'utepsa-sae-atencion';
    const INITIAL_ADMIN_EMAIL = 'oscarjunior0327@gmail.com';

    const LEGACY_TEXT_REPLACEMENTS = [
      ['\u00C3\u00A1', 'á'], ['\u00C3\u00A9', 'é'], ['\u00C3\u00AD', 'í'],
      ['\u00C3\u00B3', 'ó'], ['\u00C3\u00BA', 'ú'], ['\u00C3\u00B1', 'ñ'],
      ['\u00C3\u0081', 'Á'], ['\u00C3\u2030', 'É'], ['\u00C3\u008D', 'Í'],
      ['\u00C3\u201C', 'Ó'], ['\u00C3\u0161', 'Ú'], ['\u00C3\u2018', 'Ñ'],
      ['\u00C2\u00BF', '¿'], ['\u00C2\u00A1', '¡'], ['\u00C2\u00B7', '·'],
      ['\u00E2\u20AC\u201C', '–'], ['\u00E2\u20AC\u201D', '—'],
      ['\u00E2\u20AC\u2122', '’'], ['\u00E2\u20AC\u00A6', '…'],
      ['\u00E2\u0153\u201C', '✓'], ['\u00E2\u0153\u2022', '✕'],
      ['\u00E2\u2020\u00BB', '↻'], ['\u00E2\u2021\u201E', '⇄']
    ];

    function normalizeLegacyText(value) {
      return LEGACY_TEXT_REPLACEMENTS.reduce(
        (text, [legacy, corrected]) => text.split(legacy).join(corrected),
        value
      );
    }

    function normalizeLegacyData(value) {
      if (typeof value === 'string') return normalizeLegacyText(value);
      if (Array.isArray(value)) return value.map(normalizeLegacyData);
      if (value && Object.getPrototypeOf(value) === Object.prototype) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeLegacyData(item)]));
      }
      return value;
    }

    const CAREER_HEADS = Object.freeze({
      'Administración General': 'Viviana Gricel Sandoval Rios',
      'Ingeniería Comercial': 'Guzman Castro, Jean Paul',
      'Comercio Internacional': 'Montenegro Muñoz, Maria Renee',
      'Ingeniería en Marketing y Publicidad': 'Pedro Cesar Saavedra Romero',
      'Contaduría Pública': 'Mendez Carreño, Aracely',
      'Ingeniería Financiera': 'Mendez Carreño, Aracely',
      'Comunicación Estratégica y Digital': 'Peña Gutierrez, Juan Carlos',
      'Ingeniería Industrial y Comercial': 'Juan Ernesto Ribera Torrez',
      'Ingeniería Electrónica y Sistemas': 'Cabezas Gutierrez, Gabriel Alejandro',
      'Ingeniería Mecánica Automotriz y Agroindustrial': 'Aguilera Cernades, Jonny',
      'Ingeniería de Sistemas': 'Mendez Hurtado, Walter Javier',
      'Ingeniería en Redes y Telecomunicaciones': 'Mendez Hurtado, Walter Javier',
      'Ingeniería Eléctrica': 'Linares Rodriguez, Onel Caridad',
      'Derecho': 'Defilippis Chavez, Erika Paulina',
      'Psicología': 'Martinez Guillen, Elizabeth Monica',
      'Relaciones Internacionales': 'Elena Mercedes Camacho Quintela',
      'Administración de Turismo': 'Elena Mercedes Camacho Quintela',
      'Ingeniería de Alimentos y Negocios': 'Siomara Daniela Guzmán Cabrera'
    });

    const COURSE_TURN_SCHEDULES = Object.freeze({
      'Turno Mañana': ['07:15 - 10:00', '10:15 - 13:00'],
      'Turno Tarde': ['13:15 - 16:00', '16:15 - 19:00'],
      'Turno Noche': ['19:00 - 21:45'],
      'Turno Semi': [
        'Lunes y miércoles: 19:30 - 21:30',
        'Martes y jueves: 19:30 - 21:30',
        'Sábados: 15:00 - 19:00'
      ]
    });
const AREA_CODE_TO_CAREER = Object.freeze({
      '02': 'Ingeniería Comercial',
      '40': 'Ingeniería Eléctrica',
      '48': 'Comunicación Estratégica y Digital',
      '56': 'Psicología',
      '60': 'Administración General',
      '61': 'Relaciones Internacionales',
      '62': 'Derecho',
      '64': 'Ingeniería Electrónica y Sistemas',
      '65': 'Administración General',
      '68': 'Ingeniería Financiera',
      '70': 'Ingeniería Mecánica',
      '71': 'Ingeniería Industrial y Comercial',
      '79': 'Ingeniería de Alimentos y Negocios',
      '83': 'Ingeniería Industrial y Comercial',
      '84': 'Administración General',
      '85': 'Contaduría Pública y Finanzas',
      '88': 'Ingeniería de Sistemas',
      '90': 'Ingeniería en Marketing y Publicidad',
      '91': 'Diseño Gráfico',
      '94': 'Ingeniería en Redes y Telecomunicaciones',
      '97': 'Comercio Internacional',
      '98': 'Administración de Turismo',
      '99': 'Administración General'
    });

    const SUBJECT_CATALOG_BY_CODE = Object.freeze({
      // 02 - COMERCIAL
      '00085': { sigla: 'COR-603', subject: 'ESTRATEGIA COMERCIAL', areaCode: '02' },
      '00105': { sigla: 'AIE-110', subject: 'ECONOMIA 110', areaCode: '02' },
      '00110': { sigla: 'AMI-230', subject: 'ECONOMIA 230', areaCode: '02' },
      '00111': { sigla: 'AEN-270', subject: 'ECONOMIA 270', areaCode: '02' },
      '00112': { sigla: 'AMI-250', subject: 'ECONOMIA 250', areaCode: '02' },
      '00113': { sigla: 'AMA-280', subject: 'ECONOMIA 280', areaCode: '02' },
      '00136': { sigla: 'AED-210', subject: 'ESTADISTICA 210', areaCode: '02' },
      '00140': { sigla: 'AED-220', subject: 'ESTADISTICA 220', areaCode: '02' },
      '00361': { sigla: 'ECO-104', subject: 'INTRODUCCION A LA ECONOMIA', areaCode: '02' },
      '00363': { sigla: 'TTE-120', subject: 'SEMINARIO DE GRADO I (EMP. I)', areaCode: '02' },
      '00477': { sigla: 'TAD-150', subject: 'ECONOMIA PARA INGENIEROS', areaCode: '02' },
      '00484': { sigla: 'EST-304', subject: 'ESTADISTICAS', areaCode: '02' },
      '00575': { sigla: 'FOE-110', subject: 'FUNDAMENTOS DE ECONOMIA', areaCode: '02' },
      '00813': { sigla: 'MIN-310', subject: 'ESTADISTICA DESCRIPTIVA', areaCode: '02' },
      '00819': { sigla: 'MIN-320', subject: 'ESTADISTICA INFERENCIAL', areaCode: '02' },
      '00820': { sigla: 'FOE-130', subject: 'MICROECONOMIA', areaCode: '02' },
      '00824': { sigla: 'EMP-150', subject: 'MARKETING ESTRATEGICO', areaCode: '02' },
      '00835': { sigla: 'MKT-240', subject: 'GESTION DE VENTAS', areaCode: '02' },
      '00841': { sigla: 'ADM-270', subject: 'TECNICAS DE NEGOCIACION', areaCode: '02' },
      '00849': { sigla: 'MKT-450', subject: 'MERCADOTECNIA IV', areaCode: '02' },
      '00852': { sigla: 'FOE-150', subject: 'ECONOMIA INTERNACIONAL', areaCode: '02' },
      '00882': { sigla: 'EMP-190', subject: 'ECONOMIA', areaCode: '02' },
      '00970': { sigla: 'FOE-140', subject: 'MACROECONOMIA', areaCode: '02' },
      '00976': { sigla: 'FOE-120', subject: 'PENSAMIENTO ECONOMICO', areaCode: '02' },
      '01193': { sigla: 'FOE-120', subject: 'MICROECONOMIA', areaCode: '02' },
      '01194': { sigla: 'FOE-130', subject: 'PENSAMIENTO ECONOMICO', areaCode: '02' },
      '03007': { sigla: 'FEC-300', subject: 'FUNDAMENTOS DE ECONOMÍA', areaCode: '02' },
      '03008': { sigla: 'FEC-300', subject: 'FUNDAMENTOS DE ECONOMÍA', areaCode: '02' },
      '03028': { sigla: 'BMA-301', subject: 'ESTADÍSTICA EMPRESARIAL', areaCode: '02' },
      '03029': { sigla: 'BMA-301', subject: 'ESTADÍSTICA EMPRESARIAL', areaCode: '02' },
      '03048': { sigla: 'FEC-301', subject: 'MICROECONOMIA', areaCode: '02' },
      '03049': { sigla: 'FEC-301', subject: 'MICROECONOMIA', areaCode: '02' },
      '03083': { sigla: 'ADD-302', subject: 'DESARROLLO EMPRENDEDOR', areaCode: '02' },
      '03084': { sigla: 'CME-304', subject: 'TÉCNICAS DE NEGOCIACIÓN Y VENTAS', areaCode: '02' },
      '03085': { sigla: 'CME-304', subject: 'TÉCNICAS DE NEGOCIACIÓN Y VENTAS', areaCode: '02' },
      '03094': { sigla: 'FEC-302', subject: 'MACROECONOMÍA', areaCode: '02' },
      '03095': { sigla: 'FEC-302', subject: 'MACROECONOMÍA', areaCode: '02' },
      '03162': { sigla: 'CMA-303', subject: 'DIRECCION DE VENTAS', areaCode: '02' },
      '03166': { sigla: 'CMB-303', subject: 'ESTRATEGIA DE DISTRIBUCION', areaCode: '02' },
      '03168': { sigla: 'CIC-300', subject: 'ELECTIVA I (COMERCIAL)', areaCode: '02' },
      '03170': { sigla: 'CIC-301', subject: 'ELECTIVA II (COMERCIAL)', areaCode: '02' },
      '03172': { sigla: 'CIC-302', subject: 'ELECTIVA III (COMERCIAL)', areaCode: '02' },
      '03187': { sigla: 'BMA-301', subject: 'ESTADISTICA EMPRESARIAL', areaCode: '02' },
      '03419': { sigla: 'BMA-301', subject: 'ESTADISTICA EMPRESARIAL', areaCode: '02' },
      '03533': { sigla: 'CMB-303', subject: 'ESTRATEGIA DE DISTRIBUCIÓN', areaCode: '02' },
      '03535': { sigla: 'CMA-303', subject: 'DIRECCIÓN DE VENTAS', areaCode: '02' },
      '03555': { sigla: 'TPPY-30', subject: 'DESARROLLO EMPRESARIAL TECNOLÓGICO', areaCode: '02' },
      '04011': { sigla: 'TEI-112', subject: 'ESTADÍSTICA PARA INGENIERÍA', areaCode: '02' },
      '04052': { sigla: 'EEE-102', subject: 'ECONOMÍA EMPRESARIAL', areaCode: '02' },
      '20141': { sigla: 'INV-200', subject: 'ESTADISTICA DESCRIPTIVA SOCIAL', areaCode: '02' },
      '20189': { sigla: 'DIP-600', subject: 'PARTICIPACION DE BOLIVIA EN CONTRATOS, TRATADOS Y CONVENIOS', areaCode: '02' },
      '20244': { sigla: 'FOE-350', subject: 'ECONOMIA INTERNACIONAL II', areaCode: '02' },
      '28735': { sigla: 'FOE-150', subject: 'ECONOMIA INTERNACIONAL I', areaCode: '02' },

      // 40 - ELECTRICA
      '03326': { sigla: 'EEA-301', subject: 'CIRCUITOS ELÉCTRICOS', areaCode: '40' },
      '03447': { sigla: 'EMM-101', subject: 'MÁQUINAS HIDRAULICAS', areaCode: '40' },
      '03449': { sigla: 'ESI-101', subject: 'INSTALACIONES ELÉCTRICAS', areaCode: '40' },
      '03450': { sigla: 'ESL-103', subject: 'LÍNEAS ELÉCTRICAS Y REDES DE DISTRIBUCIÓN', areaCode: '40' },
      '03451': { sigla: 'EEE-101', subject: 'ELECTIVA I (ELÉCTRICA)', areaCode: '40' },
      '03452': { sigla: 'EMM-102', subject: 'MÁQUINAS DE CD Y DE INDUCCIÓN', areaCode: '40' },
      '03453': { sigla: 'ESS-102', subject: 'SISTEMAS ELÉCTRICOS DE POTENCIA (SEPS)', areaCode: '40' },
      '03454': { sigla: 'EMT-104', subject: 'TRANSFORMADORES Y MÁQUINAS SINCRONAS', areaCode: '40' },
      '03455': { sigla: 'ESS-104', subject: 'SUB ESTACIONES ELÉCTRICAS', areaCode: '40' },
      '03456': { sigla: 'EEE-102', subject: 'ELECTIVA II (ELÉCTRICA)', areaCode: '40' },
      '03457': { sigla: 'EMC-105', subject: 'CENTRALES ELÉCTRICAS', areaCode: '40' },
      '03458': { sigla: 'EMR-107', subject: 'RECURSOS ENERGÉTICOS Y GENERACIÓN', areaCode: '40' },
      '03459': { sigla: 'ESP-107', subject: 'PROTECCIONES ELÉCTRICAS', areaCode: '40' },
      '03460': { sigla: 'ESI-108', subject: 'INGENIERÍA DE ALTA TENSIÓN', areaCode: '40' },
      '03461': { sigla: 'EEE-103', subject: 'ELECTIVA III (ELÉCTRICA)', areaCode: '40' },
      '03462': { sigla: 'ESM-106', subject: 'TARIFACIÓN ELÉCTRICA', areaCode: '40' },
      '03463': { sigla: 'ESO-105', subject: 'OPERACIÓN, CONTROL Y SIMULACIÓN DE SEPS', areaCode: '40' },
      '03464': { sigla: 'EME-108', subject: 'ENERGIAS ALTERNATIVAS', areaCode: '40' },
      '03465': { sigla: 'EMS-109', subject: 'SISTEMAS HÍBRIDOS DE ENERGÍA', areaCode: '40' },
      '03466': { sigla: 'EMM-109', subject: 'MANTENIMIENTO ELÉCTRICO INDUSTRIAL', areaCode: '40' },
      '03959': { sigla: 'EMM-103', subject: 'MÁQUINAS TÉRMICAS', areaCode: '40' },

      // 48 - COMUNICACION ESTRATEGICA Y DIGITAL
      '00574': { sigla: 'FOG-110', subject: 'EXPRESION ORAL Y ESCRITA', areaCode: '48' },
      '00578': { sigla: 'FOG-120', subject: 'ORGANIZACION PERSONAL', areaCode: '48' },
      '00581': { sigla: 'COM-110', subject: 'INGLES I', areaCode: '48' },
      '00586': { sigla: 'COM-120', subject: 'INGLES II', areaCode: '48' },
      '00803': { sigla: 'FOG-210', subject: 'IDIOMA INGLES I', areaCode: '48' },
      '00807': { sigla: 'FOG-220', subject: 'IDIOMA INGLES II', areaCode: '48' },
      '00960': { sigla: 'RRP-160', subject: 'TECNICAS DE ORATORIA', areaCode: '48' },
      '00961': { sigla: 'RRP-170', subject: 'COMUNICACION PARA EL DESARROLLO', areaCode: '48' },
      '03005': { sigla: 'RBA-333', subject: 'EXPRESIÓN ORAL Y ESCRITA', areaCode: '48' },
      '03006': { sigla: 'RBA-333', subject: 'EXPRESIÓN ORAL Y ESCRITA', areaCode: '48' },
      '03066': { sigla: 'RIG-366', subject: 'INGLES INTERMEDIO', areaCode: '48' },
      '03154': { sigla: 'RIG-368', subject: 'INGLES AVANZADO', areaCode: '48' },
      '03174': { sigla: 'CPU-300', subject: 'TALLER DE CREATIVIDAD Y COMUNICACION', areaCode: '48' },
      '03232': { sigla: 'RIG-360', subject: 'INGLES TECNICO I', areaCode: '48' },
      '03308': { sigla: 'RIG-360', subject: 'INGLÉS TÉCNICO I', areaCode: '48' },
      '03315': { sigla: 'RIG-362', subject: 'INGLÉS TÉCNICO II', areaCode: '48' },
      '03446': { sigla: 'MCF-100', subject: 'FUNDAMENTOS DE COMUNICACIÓN I', areaCode: '48' },
      '03472': { sigla: 'MPE-100', subject: 'REDACCIÓN PERIODÍSTICA I', areaCode: '48' },
      '03473': { sigla: 'MCF-101', subject: 'FUNDAMENTOS DE COMUNICACIÓN II', areaCode: '48' },
      '03474': { sigla: 'MDI-100', subject: 'TALLER DE FOTOGRAFÍA DIGITAL', areaCode: '48' },
      '03475': { sigla: 'MPE-101', subject: 'REDACCIÓN PERIODÍSTICA II', areaCode: '48' },
      '03476': { sigla: 'MPE-103', subject: 'PERIODISMO CORPORATIVO Y DIGITAL', areaCode: '48' },
      '03477': { sigla: 'MCP-300', subject: 'PROTOCOLO Y EVENTOS', areaCode: '48' },
      '03478': { sigla: 'MDI-101', subject: 'EDICIÓN DIGITAL Y BANDA SONORA', areaCode: '48' },
      '03479': { sigla: 'MDI-102', subject: 'CINE DIGITAL', areaCode: '48' },
      '03480': { sigla: 'MPE-102', subject: 'PERIODISMO DIGITAL EN INTERNET', areaCode: '48' },
      '03481': { sigla: 'MCC-207', subject: 'COMUNICACION PARA EL DESARROLLO', areaCode: '48' },
      '03482': { sigla: 'MDI-105', subject: 'TELEVISIÓN DIGITAL', areaCode: '48' },
      '03483': { sigla: 'MDS-200', subject: 'SEMIOLOGÍA APLICADA', areaCode: '48' },
      '03484': { sigla: 'MDI-103', subject: 'ADMINISTRACIÓN DE REDES SOCIALES', areaCode: '48' },
      '03485': { sigla: 'MDI-104', subject: 'AUDIOVISUALES DIGITALES CORPORATIVOS', areaCode: '48' },
      '03486': { sigla: 'MCC-201', subject: 'IMAGEN Y COMUNICACIÓN', areaCode: '48' },
      '03487': { sigla: 'MIN-100', subject: 'INVESTIGACIÓN EN COMUNICACIÓN', areaCode: '48' },
      '03488': { sigla: 'MIC-101', subject: 'GESTIÓN DE LA MARCA', areaCode: '48' },
      '03489': { sigla: 'MCC-202', subject: 'DIRECCIÓN EN COMUNICACIÓN', areaCode: '48' },
      '03490': { sigla: 'MIC-102', subject: 'REPUTACIÓN CORPORATIVA', areaCode: '48' },
      '03491': { sigla: 'MCC-205', subject: 'PLAN ESTRATÉGICO DE COMUNICACIÓN', areaCode: '48' },
      '03492': { sigla: 'MCE-100', subject: 'ELECTIVA I (COMUNICACIÓN)', areaCode: '48' },
      '03493': { sigla: 'MCC-206', subject: 'ASESORÍAS EN COMUNICACIÓN INTEGRAL', areaCode: '48' },
      '03494': { sigla: 'MCC-204', subject: 'COMUNICACIÓN PARA GOBIERNOS', areaCode: '48' },
      '03495': { sigla: 'MCE-101', subject: 'ELECTIVA II (COMUNICACIÓN)', areaCode: '48' },
      '03497': { sigla: 'MCF-100', subject: 'FUNDAMENTOS DE COMUNICACIÓN I', areaCode: '48' },
      '03498': { sigla: 'MPE-100', subject: 'REDACCIÓN PERIODISTICA I', areaCode: '48' },
      '03499': { sigla: 'CPU-300', subject: 'TALLER DE CREATIVIDAD Y COMUNICACIÓN', areaCode: '48' },
      '03501': { sigla: 'MPE-101', subject: 'REDACCIÓN PERIODISTICA II', areaCode: '48' },
      '03502': { sigla: 'MCF-101', subject: 'FUNDAMENTOS DE COMUNICACIÓN II', areaCode: '48' },
      '03503': { sigla: 'MCP-300', subject: 'PROTOCOLO Y EVENTOS', areaCode: '48' },
      '03504': { sigla: 'MDI-100', subject: 'TALLER DE FOTOGRAFÍA DIGITAL', areaCode: '48' },
      '03505': { sigla: 'MPE-103', subject: 'PERIODISMO CORPORATIVO Y DIGITAL', areaCode: '48' },
      '03506': { sigla: 'MDI-102', subject: 'CINE DIGITAL', areaCode: '48' },
      '03508': { sigla: 'MDI-101', subject: 'EDICIÓN DIGITAL Y BANDA SONORA', areaCode: '48' },
      '03509': { sigla: 'MDI-103', subject: 'ADMINISTRACIÓN DE REDES SOCIALES', areaCode: '48' },
      '03510': { sigla: 'MPE-102', subject: 'PERIODISMO DIGITAL EN INTERNET', areaCode: '48' },
      '03511': { sigla: 'MCC-207', subject: 'COMUNICACIÓN PARA EL DESARROLLO', areaCode: '48' },
      '03513': { sigla: 'MDI-104', subject: 'AUDIOVISUALES DIGITALES CORPORATIVOS', areaCode: '48' },
      '03514': { sigla: 'MCC-202', subject: 'DIRECCIÓN EN COMUNICACIÓN', areaCode: '48' },
      '03516': { sigla: 'MDI-105', subject: 'TELEVISIÓN DIGITAL', areaCode: '48' },
      '03518': { sigla: 'CMB-304', subject: 'ESTRATEGIA DE COMUNICACIÓN', areaCode: '48' },
      '03519': { sigla: 'MCC-205', subject: 'PLAN ESTRATÉGICO DE COMUNICACIÓN', areaCode: '48' },
      '03521': { sigla: 'MIN-100', subject: 'INVESTIGACIÓN EN COMUNICACIÓN', areaCode: '48' },
      '03522': { sigla: 'CPU-306', subject: 'GESTIÓN DE CAMPAÑAS PUBLICITARIAS', areaCode: '48' },
      '03523': { sigla: 'MPE-104', subject: 'ÉTICA DEL PERIODISMO', areaCode: '48' },
      '03524': { sigla: 'MIC-101', subject: 'GESTIÓN DE LA MARCA', areaCode: '48' },
      '03526': { sigla: 'MCC-201', subject: 'IMAGEN Y COMUNICACIÓN', areaCode: '48' },
      '03527': { sigla: 'MCC-206', subject: 'ASESORÍAS EN COMUNICACIÓN INTEGRAL', areaCode: '48' },
      '03528': { sigla: 'MIC-102', subject: 'REPUTACIÓN CORPORATIVA', areaCode: '48' },
      '03550': { sigla: 'TRBA-33', subject: 'EXPRESION ORAL Y ESCRITA TEC', areaCode: '48' },
      '03754': { sigla: 'SIP-211', subject: 'SOCIEDAD DE LA INFORMACIÓN Y EL CONOCIMIENTO', areaCode: '48' },
      '03755': { sigla: 'CPD-212', subject: 'CAMBIO DE PARADIGMA, DIGITALIZACIÓN', areaCode: '48' },
      '03756': { sigla: 'CDM-213', subject: 'CONTENIDO DIGITALES Y MARCA', areaCode: '48' },
      '03757': { sigla: 'ECD-214', subject: 'ESTRATEGIAS DE CONTENIDOS EN EL MUNDO DIGITAL', areaCode: '48' },
      '03758': { sigla: 'GVP-215', subject: 'GENERACIÓN DE VALOR Y POSICIONAMIENTO', areaCode: '48' },
      '04003': { sigla: 'GHC-102', subject: 'HABILIDADES DE COMUNICACIÓN', areaCode: '48' },

      // 56 - PSICOLOGIA
      '00579': { sigla: 'COM-100', subject: 'ORGANIZACION PERSONAL (FET)', areaCode: '56' },
      '03002': { sigla: 'RBA-330', subject: 'INTRODUCCIÓN A LA VIDA UNIVERSITARIA', areaCode: '56' },
      '03549': { sigla: 'TRBA-33', subject: 'INTRODUCCIÓN A LA VIDA UNIVERSITARIA TEC', areaCode: '56' },
      '03556': { sigla: 'SOC-100', subject: 'SOCIOLOGÍA', areaCode: '56' },
      '03558': { sigla: 'BIO-100', subject: 'PSICOBIOLOGÍA', areaCode: '56' },
      '03559': { sigla: 'INV-100', subject: 'PSICOESTADÍSTICA', areaCode: '56' },
      '03560': { sigla: 'PSI-100', subject: 'PSICOLOGÍA GENERAL', areaCode: '56' },
      '03561': { sigla: 'SOC-101', subject: 'ANTROPOLOGÍA CULTURAL', areaCode: '56' },
      '03562': { sigla: 'BIO-101', subject: 'BASES BIOLÓGICAS DEL COMPORTAMIENTO', areaCode: '56' },
      '03563': { sigla: 'PSI-101', subject: 'DESARROLLO HUMANO', areaCode: '56' },
      '03564': { sigla: 'PSI-102', subject: 'TEORÍAS Y SISTEMAS', areaCode: '56' },
      '03565': { sigla: 'PSI-103', subject: 'TEORÍAS DE LA PERSONALIDAD', areaCode: '56' },
      '03566': { sigla: 'BIO-102', subject: 'NEUROPSICOLOGÍA', areaCode: '56' },
      '03567': { sigla: 'PSI-104', subject: 'PSICOLOGÍA DEL APRENDIZAJE', areaCode: '56' },
      '03568': { sigla: 'PSI-105', subject: 'PSICOANÁLISIS', areaCode: '56' },
      '03569': { sigla: 'PSI-106', subject: 'PSICOLOGÍA DE GRUPOS', areaCode: '56' },
      '03570': { sigla: 'SOC-102', subject: 'PSICOLOGÍA SOCIAL', areaCode: '56' },
      '03571': { sigla: 'PSI-107', subject: 'PSICOPATOLOGÍA', areaCode: '56' },
      '03572': { sigla: 'PSI-108', subject: 'TÉCNICAS PROYECTIVAS', areaCode: '56' },
      '03573': { sigla: 'ORG-100', subject: 'PSICOLOGÍA DEL TRABAJO Y DE LAS ORGANIZACIONES', areaCode: '56' },
      '03574': { sigla: 'SOC-103', subject: 'PSICOLINGUISTICA', areaCode: '56' },
      '03575': { sigla: 'SOC-104', subject: 'ÉTICA Y DEONTOLOGÍA', areaCode: '56' },
      '03576': { sigla: 'PSI-109', subject: 'EVALUACIÓN PSICOLÓGICA', areaCode: '56' },
      '03577': { sigla: 'PSI-110', subject: 'PSICOLOGÍA COGNITIVO CONDUCTUAL', areaCode: '56' },
      '03578': { sigla: 'INV-102', subject: 'PSICOMETRÍA', areaCode: '56' },
      '03579': { sigla: 'PSI-111', subject: 'PSICOSEXUALIDAD', areaCode: '56' },
      '03580': { sigla: 'PSI-112', subject: 'PSICODIAGNÓSTICO', areaCode: '56' },
      '03581': { sigla: 'PSI-113', subject: 'PSICOLOGÍA EDUCATIVA', areaCode: '56' },
      '03582': { sigla: 'ELE-100', subject: 'ELECTIVA I (PSICOLOGIA)', areaCode: '56' },
      '03583': { sigla: 'ORG-101', subject: 'TÉCNICAS DE INTERVENCIÓN ORGANIZACIONAL', areaCode: '56' },
      '03584': { sigla: 'SOC-105', subject: 'TÉCNICAS DE INTERVENCIÓN SOCIAL', areaCode: '56' },
      '03585': { sigla: 'PSI-114', subject: 'PSICOLOGÍA SISTÉMICA', areaCode: '56' },
      '03586': { sigla: 'PSI-115', subject: 'TÉCNICAS DE INTERVENCIÓN CLÍNICA', areaCode: '56' },
      '03587': { sigla: 'ELE-101', subject: 'ELECTIVA II (PSICOLOGÍA)', areaCode: '56' },
      '03588': { sigla: 'INV-103', subject: 'TALLER DE GRADO', areaCode: '56' },
      '03589': { sigla: 'PSI-116', subject: 'TÉCNICAS DE INTERVENCIÓN EDUCATIVA', areaCode: '56' },
      '03590': { sigla: 'PSI-117', subject: 'GRUPO RELACIONAL', areaCode: '56' },
      '03591': { sigla: 'ELE-102', subject: 'ELECTIVA III (PSICOLOGÍA)', areaCode: '56' },
      '03992': { sigla: 'GDI-101', subject: 'DESARROLLO INTEGRAL', areaCode: '56' },
      '04050': { sigla: 'GDI-101', subject: 'DESARROLLO INTEGRAL', areaCode: '56' },
      '10069': { sigla: 'EPO-210', subject: 'PSICOLOGÍA ORGANIZACIONAL', areaCode: '56' },
      '10070': { sigla: 'EPE-211', subject: 'PSICOLOGÍA EDUCATIVA', areaCode: '56' },
      '10071': { sigla: 'EPC-212', subject: 'PSICOLOGÍA CLÍNICA', areaCode: '56' },
      '10072': { sigla: 'EPF-213', subject: 'PSICOLOGÍA FORENSE', areaCode: '56' },
      '10073': { sigla: 'ECO-214', subject: 'PSICOLOGÍA COMUNITARIA', areaCode: '56' },

      // 60 - ADMINISTRATIVA
      '00004': { sigla: 'ADM-104', subject: 'ADMINISTRACION', areaCode: '60' },
      '00027': { sigla: 'ADM-901', subject: 'POLITICA EMPRESARIAL', areaCode: '60' },
      '00246': { sigla: 'MET-606', subject: 'METODOLOGIA DE LA INVESTIGACION', areaCode: '60' },
      '00869': { sigla: 'ERH-120', subject: 'LIDERAZGO Y ESTILOS DE DIRECCION', areaCode: '60' },
      '00871': { sigla: 'ERH-110', subject: 'RECURSOS HUMANOS Y VENTAJA COMPETITIVA', areaCode: '60' },
      '00872': { sigla: 'ERH-130', subject: 'LA COMUNICACION EN LA EMPRESA', areaCode: '60' },
      '00873': { sigla: 'ERH-140', subject: 'CREACION Y CONDUCCION DE EQUIPOS DE TRABAJO', areaCode: '60' },
      '00874': { sigla: 'ERH-150', subject: 'CAMBIO ORGANIZACIONAL Y CULTURAL', areaCode: '60' },
      '00937': { sigla: 'ADM-350', subject: 'ADMINISTRACION DE PEQ. Y MEDIANAS EMPRESAS', areaCode: '60' },
      '01175': { sigla: 'INT-001', subject: 'INTERDISCIPLINA I', areaCode: '60' },
      '20266': { sigla: 'DSE-370', subject: 'SEMINARIO ESPECIAL 2', areaCode: '60' },
      '20497': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '60' },
      '20509': { sigla: 'COM-190', subject: 'ELECTIVA III(EMP II)', areaCode: '60' },
      '20549': { sigla: 'SSO-005', subject: 'COMPENSACION', areaCode: '60' },
      '20632': { sigla: 'CTD-100', subject: 'COSTOS PARA LA TOMA DE DECISIONES', areaCode: '60' },
      '20633': { sigla: 'ADR-101', subject: 'ANALISIS DE RIESGOS', areaCode: '60' },
      '20634': { sigla: 'PDC-102', subject: 'PRESUPUESTO DE CAPITAL', areaCode: '60' },
      '20635': { sigla: 'ADC-103', subject: 'ANALISIS DE CARTERA', areaCode: '60' },
      '20636': { sigla: 'EDF-104', subject: 'ESTRATEGIA DE FINANCIAMIENTO', areaCode: '60' },

      // 61 - RELACIONES INTERNACIONALES
      '00934': { sigla: 'LIN-111', subject: 'LINGUISTICA GENERAL', areaCode: '61' },
      '00953': { sigla: 'RRP-140', subject: 'OPINION PUBLICA', areaCode: '61' },
      '00954': { sigla: 'RRP-150', subject: 'RELACIONES PUBLICAS II', areaCode: '61' },
      '00955': { sigla: 'RRP-180', subject: 'TALLER DE MEDIOS DE COMUNICACION', areaCode: '61' },
      '00956': { sigla: 'RRP-210', subject: 'PLANIFICACION DE LAS RELACIONES PUBLICAS', areaCode: '61' },
      '00957': { sigla: 'RRP-230', subject: 'PROTOCOLO Y CEREMONIAL', areaCode: '61' },
      '00958': { sigla: 'RRP-260', subject: 'RELACIONES PUBLICAS III', areaCode: '61' },
      '00959': { sigla: 'PRO-720', subject: 'PROYECTO DE RELACIONES PUBLICAS', areaCode: '61' },
      '00979': { sigla: 'COM-140', subject: 'ANALISIS DE ENTORNO', areaCode: '61' },
      '01010': { sigla: 'RRP-120', subject: 'FUNDAMENTOS DE COMUNICACION', areaCode: '61' },
      '01011': { sigla: 'PUB-220', subject: 'PERIODISMO Y REDACCION', areaCode: '61' },
      '01012': { sigla: 'RRP-130', subject: 'RELACIONES PUBLICAS I', areaCode: '61' },
      '01111': { sigla: 'DER-120', subject: 'CIENCIAS POLITICAS', areaCode: '61' },
      '01164': { sigla: 'CUL-001', subject: 'ANTROPOLOGIA CULTURAL Y SOCIAL DE BOLIVIA', areaCode: '61' },
      '01165': { sigla: 'CUL-002', subject: 'CULTURA Y CIVILIZACION ANGLOAMERICANA I', areaCode: '61' },
      '01166': { sigla: 'CUL-003', subject: 'CULTURA Y CIVILIZACION ANGLOAMERICANA II', areaCode: '61' },
      '01167': { sigla: 'PLA-001', subject: 'TALLER DE PLANIFICACION Y DISEÑO DE PROGRAMAS', areaCode: '61' },
      '01168': { sigla: 'EVA-001', subject: 'TALLER DE EVALUACION Y DISEÑO DE MATERIAL', areaCode: '61' },
      '01169': { sigla: 'TRA-001', subject: 'INTRODUCCION A LA TRADUCCION I', areaCode: '61' },
      '01170': { sigla: 'TRA-002', subject: 'TALLER DE TRADUCCION I', areaCode: '61' },
      '01171': { sigla: 'TRA-003', subject: 'TALLER DE TRADUCCION II', areaCode: '61' },
      '01172': { sigla: 'PRA-001', subject: 'PRACTICA DOCENTE I', areaCode: '61' },
      '01173': { sigla: 'PRA-002', subject: 'PRACTICA DOCENTE II', areaCode: '61' },
      '01174': { sigla: 'EVA-003', subject: 'SEMINARIO DE EVALUACION DEL APRENDIZAJE', areaCode: '61' },
      '03379': { sigla: 'RBA-334', subject: 'ORATORIA', areaCode: '61' },
      '03411': { sigla: 'RBA-331', subject: 'INTRODUCCION A LA SOCIOLOGÍA', areaCode: '61' },
      '03413': { sigla: 'RHI-310', subject: 'HISTORIA POLÍTICA Y SOCIAL DEL MUNDO CONTEMPORÁNEO I', areaCode: '61' },
      '03414': { sigla: 'REC-350', subject: 'ESTRUCTURA ECONÓMICA MUNDIAL', areaCode: '61' },
      '03415': { sigla: 'RHI-311', subject: 'HISTORIA POLÍTICA Y SOCIAL DE AMÉRICA LATINA I', areaCode: '61' },
      '03416': { sigla: 'RRI-330', subject: 'INTRODUCCIÓN A LAS RELACIONES INTERNACIONALES', areaCode: '61' },
      '03417': { sigla: 'RRI-340', subject: 'POLÍTICA INTERNACIONAL', areaCode: '61' },
      '03420': { sigla: 'RHI-312', subject: 'HISTORIA DE LAS RELACIONES INTERNACIONALES DE BOLIVIA', areaCode: '61' },
      '03421': { sigla: 'REC-351', subject: 'ESTRUCTURA ECONÓMICA DE BOLIVIA', areaCode: '61' },
      '03422': { sigla: 'RHI-313', subject: 'HISTORIA POLÍTICA Y SOCIAL DEL MUNDO CONTEMPORÁNEO II', areaCode: '61' },
      '03423': { sigla: 'REC-352', subject: 'GEOPOLÍTICA', areaCode: '61' },
      '03424': { sigla: 'RBA-335', subject: 'PROTOCOLO Y CEREMONIAL', areaCode: '61' },
      '03425': { sigla: 'RBA-336', subject: 'SOCIOLOGÍA DE LAS RELACIONES INTERNACIONALES', areaCode: '61' },
      '03426': { sigla: 'RHI-314', subject: 'HISTORIA POLÍTICA Y SOCIAL DE AMERICA LATINA II', areaCode: '61' },
      '03427': { sigla: 'RRI-341', subject: 'TEORÍA Y PRÁCTICA DE LAS RELACIONES INTERNACIONALES I', areaCode: '61' },
      '03428': { sigla: 'CCT-302', subject: 'INTEGRACIÓN ECONÓMICA', areaCode: '61' },
      '03429': { sigla: 'RHI-315', subject: 'POLÍTICA EXTERIOR DE BOLIVIA', areaCode: '61' },
      '03430': { sigla: 'RES-372', subject: 'RESOLUCIÓN DE CONFLICTOS INTERCULTURALES', areaCode: '61' },
      '03431': { sigla: 'CGO-307', subject: 'LOGÍSTICA Y DISTRIBUCIÓN FÍSICA INTERNACIONAL', areaCode: '61' },
      '03432': { sigla: 'RRI-342', subject: 'TEORÍA Y PRÁCTICA DE LAS RELACIONES INTERNACIONALES II', areaCode: '61' },
      '03433': { sigla: 'REC-354', subject: 'DESARROLLO HUMANO', areaCode: '61' },
      '03434': { sigla: 'RHI-316', subject: 'ORGANISMOS INTERNACIONALES', areaCode: '61' },
      '03435': { sigla: 'REI-100', subject: 'ELECTIVA (RELACIONES INTERNACIONALES)', areaCode: '61' },
      '03436': { sigla: 'RHI-317', subject: 'TRATADOS Y ACUERDOS INTERNACIONALES', areaCode: '61' },
      '03437': { sigla: 'RRI-343', subject: 'TALLER DE ANÁLISIS CRÍTICO I', areaCode: '61' },
      '03438': { sigla: 'REI-200', subject: 'ELECTIVA II (RELACIONES INTERNACIONALES)', areaCode: '61' },
      '03439': { sigla: 'RRI-345', subject: 'DISEÑO Y EVALUACIÓN DE PROYECTOS SOCIALES', areaCode: '61' },
      '03440': { sigla: 'CGE-307', subject: 'NEGOCIACIÓN INTERNACIONAL', areaCode: '61' },
      '03441': { sigla: 'RES-374', subject: 'SIMULACIÓN DE LA OEA', areaCode: '61' },
      '03442': { sigla: 'RRI-344', subject: 'TALLER DE ANÁLISIS CRÍTICO II', areaCode: '61' },
      '03443': { sigla: 'RRI-346', subject: 'TALLER DE GRADUACIÓN (RELACIONES INTERNACIONALES)', areaCode: '61' },
      '03444': { sigla: 'REI-300', subject: 'ELECTIVA III (RELACIONES INTERNACIONALES)', areaCode: '61' },
      '03468': { sigla: 'CGE-301', subject: 'INTERNACIONALIZACIÓN DE LA EMPRESA', areaCode: '61' },
      '04014': { sigla: 'GDS-105', subject: 'DESARROLLO SOSTENIBLE', areaCode: '61' },
      '04053': { sigla: 'DTE-102', subject: 'TEORÍA DEL ESTADO', areaCode: '61' },
      '04054': { sigla: 'RSO-115', subject: 'SOCIOLOGÍA', areaCode: '61' },
      '04055': { sigla: 'RHI-101', subject: 'HISTORIA POLÍTICA Y SOCIAL DEL MUNDO CONTEMPORÁNEO I', areaCode: '61' },
      '20131': { sigla: 'LIN-002', subject: 'INGLES II', areaCode: '61' },
      '20132': { sigla: 'RNA-110', subject: 'HISTORIA POLITICA DE AMERICA LATINA', areaCode: '61' },
      '20133': { sigla: 'OIN-200', subject: 'EVOLUCION POLITICA Y SOCIAL DE GRANDES ESTADOS MODERNOS', areaCode: '61' },
      '20134': { sigla: 'GEO-110', subject: 'GEOGRAFIA ECONOMICA DE BOLIVIA', areaCode: '61' },
      '20135': { sigla: 'RIN-140', subject: 'INTRODUCCION A LAS RELACIONES INTERNACIONALES', areaCode: '61' },
      '20136': { sigla: 'RCP-140', subject: 'RESOLUCION ALTERNATIVA DE CONFLICTOS I', areaCode: '61' },
      '20137': { sigla: 'GEO-220', subject: 'GEOGRAFIA ECONOMICA MUNDIAL', areaCode: '61' },
      '20138': { sigla: 'INT-300', subject: 'INTEGRACION INTERNACIONAL I', areaCode: '61' },
      '20139': { sigla: 'RNA-120', subject: 'HISTORIA DE LAS RELACIONES INTERNACIONALES DE BOLIVIA', areaCode: '61' },
      '20140': { sigla: 'OIN-210', subject: 'EVOLUCION POLITICA Y SOCIAL DE GRANDES ESTADOS MODERNOS', areaCode: '61' },
      '20142': { sigla: 'RNA-130', subject: 'REALIDAD NACIONAL E INTERNACIONAL', areaCode: '61' },
      '20143': { sigla: 'RIN-160', subject: 'HISTORIA DEL PENSAMIENTO POLITICO', areaCode: '61' },
      '20144': { sigla: 'GEO-230', subject: 'GEOPOLITICA', areaCode: '61' },
      '20145': { sigla: 'RCP-180', subject: 'RESOLUCION ALTERNATIVA DE CONFLICTOS II', areaCode: '61' },
      '20146': { sigla: 'INT-310', subject: 'INTEGRACION INTERNACIONAL II', areaCode: '61' },
      '20147': { sigla: 'RIN-150', subject: 'TEORIA DE LAS RELACIONES INTERNACIONALES', areaCode: '61' },
      '20148': { sigla: 'OIN-220', subject: 'ORGANIZACIONES INTERNACIONALES I', areaCode: '61' },
      '20149': { sigla: 'NTR-100', subject: 'NUEVAS TENDENCIAS EN LAS RELACIONES INTERNACIONALES I', areaCode: '61' },
      '20150': { sigla: 'INT-320', subject: 'INTEGRACION INTERNACIONAL III', areaCode: '61' },
      '20151': { sigla: 'GEO-240', subject: 'TALLER DE CONCENTRACION GEOGRAFICA', areaCode: '61' },
      '20152': { sigla: 'RCP-200', subject: 'NEGOCIACION INTERNACIONAL', areaCode: '61' },
      '20153': { sigla: 'RNA-140', subject: 'POLITICA EXTERIOR ACTUAL DE BOLIVIA', areaCode: '61' },
      '20154': { sigla: 'OIN-230', subject: 'ORGANIZACIONES INTERNACIONALES II', areaCode: '61' },
      '20155': { sigla: 'RIN-170', subject: 'TALLER DE ANALISIS CRITICO I', areaCode: '61' },
      '20156': { sigla: 'FOE-145', subject: 'TEORIAS DE DESARROLLO', areaCode: '61' },
      '20157': { sigla: 'NTR-110', subject: 'NUEVAS TENDENCIAS EN LAS RELACIONES INTERNACIONALES II', areaCode: '61' },
      '20158': { sigla: 'INV-300', subject: 'PRACTICA MODELO ASAMBLEA OEA', areaCode: '61' },
      '20160': { sigla: 'FOG-250', subject: 'ORATORIA', areaCode: '61' },
      '20161': { sigla: 'INV-400', subject: 'PASANTIA EN ASUNTOS EXTERNOS', areaCode: '61' },
      '20162': { sigla: 'NTR-120', subject: 'NUEVAS TENDENCIAS EN RELACIONES INTERNACIONALES III', areaCode: '61' },
      '20163': { sigla: 'RCP-260', subject: 'CULTURA DE PAZ', areaCode: '61' },
      '20164': { sigla: 'RIN-180', subject: 'ANALISIS CRITICO II', areaCode: '61' },
      '20165': { sigla: 'NTR-130', subject: 'DINAMICA DE GLOBALIZACION', areaCode: '61' },
      '20166': { sigla: 'COM-100', subject: 'NORMAS DEL COMERCIO INTERNACIONAL', areaCode: '61' },
      '20167': { sigla: 'RCP-240', subject: 'CORTE INTERNACIONAL DE JUSTICIA', areaCode: '61' },
      '20168': { sigla: 'RNA-150', subject: 'RENEGOCIACIONES DEUDA EXTERNA', areaCode: '61' },
      '20169': { sigla: 'INV-500', subject: 'SEMINARIO DE GRADO', areaCode: '61' },
      '20170': { sigla: 'INV-600', subject: 'SEMINARIO DE GRADO II', areaCode: '61' },
      '20172': { sigla: 'NEG-100', subject: 'INTRODUCCION A LA NEGOCIACION', areaCode: '61' },
      '20173': { sigla: 'COM-100', subject: 'NORMAS DEL COMERCIO INTERNACIONAL', areaCode: '61' },
      '20174': { sigla: 'NEG-150', subject: 'DIMENSION HUMANA DE LA NEGOCIACION', areaCode: '61' },
      '20176': { sigla: 'NEG-200', subject: 'DIMENSION TECNICA DE LA NEGOCIACION', areaCode: '61' },
      '20178': { sigla: 'RNA-150', subject: 'RENEGOCIACIONES DEUDA EXTERNA', areaCode: '61' },
      '20179': { sigla: 'NEG-250', subject: 'CULTURA DE LA NEGOCIACION', areaCode: '61' },
      '20180': { sigla: 'NEG-300', subject: 'NEGOCIACIONES INTERPERSONALES, INTEREMPRESARIALES E INTERNACIONALES', areaCode: '61' },
      '20181': { sigla: 'INT-320', subject: 'FEDERALISMO', areaCode: '61' },
      '20182': { sigla: 'COM-300', subject: 'COMERCIO EXTERIOR DE BOLIVIA', areaCode: '61' },
      '20183': { sigla: 'IGT-300', subject: 'INGLES TECNICO III', areaCode: '61' },
      '20184': { sigla: 'COM-400', subject: 'TALLER DE COMERCIO ELECTRONICO', areaCode: '61' },
      '20185': { sigla: 'NEG-350', subject: 'TALLER DE SIMULACION DE NEGOCIACION', areaCode: '61' },
      '20186': { sigla: 'DIP-500', subject: 'SISTEMAS JURIDICOS INTERNACIONALES', areaCode: '61' },
      '20191': { sigla: 'NTR-100', subject: 'NUEVAS TENDENCIAS EN RELACIONES INTERNACIONALES I', areaCode: '61' },
      '20193': { sigla: 'DAP-410', subject: 'CONTRATOS INTERNACIONALES', areaCode: '61' },
      '20198': { sigla: 'LIN-011', subject: 'PORTUGUES I', areaCode: '61' },
      '20200': { sigla: 'LIN-112', subject: 'GRAMATICA DEL CASTELLANO I', areaCode: '61' },
      '20201': { sigla: 'PED-001', subject: 'PEDAGOGIA Y DIDACTICA GENERAL', areaCode: '61' },
      '20203': { sigla: 'SOC-001', subject: 'SOCIOLOGIA DE LA EDUCACION', areaCode: '61' },
      '20204': { sigla: 'LIN-012', subject: 'PORTUGUES II', areaCode: '61' },
      '20205': { sigla: 'LIN-003', subject: 'INGLES III', areaCode: '61' },
      '20206': { sigla: 'LIN-113', subject: 'GRAMATICA INGLESA I', areaCode: '61' },
      '20207': { sigla: 'LIN-009', subject: 'LECTURA COMPRENSIVA EN INGLES', areaCode: '61' },
      '20208': { sigla: 'PSI-001', subject: 'PSICOLOGIA DE LA EDUCACION', areaCode: '61' },
      '20210': { sigla: 'LIN-013', subject: 'PORTUGUES III', areaCode: '61' },
      '20211': { sigla: 'LIN-004', subject: 'INGLES IV', areaCode: '61' },
      '20212': { sigla: 'LIN-114', subject: 'GRAMATICA DEL CASTELLANO II', areaCode: '61' },
      '20213': { sigla: 'LIN-010', subject: 'FONETICA INGLESA', areaCode: '61' },
      '20215': { sigla: 'LEX-011', subject: 'LEXICO ESPECIALIZADO', areaCode: '61' },
      '20216': { sigla: 'LIN-014', subject: 'PORTUGUES IV', areaCode: '61' },
      '20217': { sigla: 'LIN-005', subject: 'INGLES V', areaCode: '61' },
      '20218': { sigla: 'LIN-116', subject: 'GRAMATICA INGLESA II', areaCode: '61' },
      '20219': { sigla: 'LIN-118', subject: 'REDACCION Y COMPOSICION INGLESA', areaCode: '61' },
      '20220': { sigla: 'LIN-115', subject: 'GRAMATICA DEL CASTELLANO III', areaCode: '61' },
      '20221': { sigla: 'MET-001', subject: 'METODOLOGIA DE LA ENSEÑANZA DE LENGUAS EXTRANJERAS I', areaCode: '61' },
      '20223': { sigla: 'LIN-006', subject: 'INGLES VI', areaCode: '61' },
      '20224': { sigla: 'LIN-117', subject: 'GRAMATICA INGLESA III', areaCode: '61' },
      '20225': { sigla: 'LIN-020', subject: 'ANALISIS DE CONTRASTE DEL INGLES Y DEL CASTELLANO', areaCode: '61' },
      '20227': { sigla: 'MET-002', subject: 'METODOLOGIA DE LA ENSEÑANZA DE LENGUAS EXTRANJERAS II', areaCode: '61' },
      '20229': { sigla: 'LIT-001', subject: 'LITERATURA INGLESA', areaCode: '61' },
      '20230': { sigla: 'LIN-007', subject: 'INGLES VII', areaCode: '61' },
      '20231': { sigla: 'INV-001', subject: 'INTRODUCCION A LA INVESTIGACION', areaCode: '61' },
      '20232': { sigla: 'LIT-002', subject: 'LITERATURA AMERICANA', areaCode: '61' },
      '20235': { sigla: 'LIN-008', subject: 'INGLES VIII', areaCode: '61' },
      '20236': { sigla: 'INV-002', subject: 'METODOLOGIA DE LA INVESTIGACION EN LENGUAS EXTRANJERAS', areaCode: '61' },
      '20242': { sigla: 'TES-001', subject: 'SEMINARIO DE TESIS DE GRADO', areaCode: '61' },
      '20243': { sigla: 'TES-002', subject: 'TESIS DE GRADO', areaCode: '61' },
      '20249': { sigla: 'FOG-230', subject: 'PROTOCOLO Y CEREMONIAL', areaCode: '61' },

      // 62 - DERECHO
      '00185': { sigla: 'TAD-190', subject: 'LEGISLACION PARA INGENIEROS', areaCode: '62' },
      '00374': { sigla: 'ALL-180', subject: 'ASPECTOS LEGALES 180', areaCode: '62' },
      '00375': { sigla: 'ALE-170', subject: 'ASPECTOS LEGALES 170', areaCode: '62' },
      '00378': { sigla: 'ALT-240', subject: 'ASPECTOS LEGALES 240', areaCode: '62' },
      '00576': { sigla: 'LEG-110', subject: 'DERECHO I', areaCode: '62' },
      '00804': { sigla: 'LEG-120', subject: 'DERECHO II', areaCode: '62' },
      '00897': { sigla: 'EMP-110', subject: 'LEGISLACION PARA INGENIEROS', areaCode: '62' },
      '01040': { sigla: 'DCO-160', subject: 'DERECHO CONSTITUCIONAL', areaCode: '62' },
      '01041': { sigla: 'DCR-290', subject: 'DERECHO CIVIL II (DERECHOS REALES)', areaCode: '62' },
      '01042': { sigla: 'DCR-230', subject: 'CRIMINOLOGIA', areaCode: '62' },
      '01043': { sigla: 'DOJ-190', subject: 'DERECHO ORGANICO, JUDICIAL Y DEL MINISTERIO PUBLICO', areaCode: '62' },
      '01044': { sigla: 'DCO-300', subject: 'DERECHO CIVIL III (OBLIGACIONES)', areaCode: '62' },
      '01045': { sigla: 'DML-240', subject: 'MEDICINA LEGAL', areaCode: '62' },
      '01046': { sigla: 'DPE-250', subject: 'DERECHO PENAL I', areaCode: '62' },
      '01047': { sigla: 'DCC-310', subject: 'DERECHO CIVIL IV (CONTRATOS)', areaCode: '62' },
      '01048': { sigla: 'DCO-360', subject: 'DERECHO COMERCIAL I', areaCode: '62' },
      '01049': { sigla: 'DEP-120', subject: 'ECONOMIA POLITICA', areaCode: '62' },
      '01050': { sigla: 'DMI-108', subject: 'METODOLOGIA DE LA INVESTIGACION II', areaCode: '62' },
      '01051': { sigla: 'DCO-370', subject: 'DERECHO COMERCIAL II', areaCode: '62' },
      '01052': { sigla: 'DPC-170', subject: 'DERECHO PROCESAL CONSTITUCIONAL', areaCode: '62' },
      '01053': { sigla: 'DCS-320', subject: 'DERECHO CIVIL V (SUCESIONES)', areaCode: '62' },
      '01054': { sigla: 'DSJ-140', subject: 'SOCIOLOGIA DEL DERECHO', areaCode: '62' },
      '01055': { sigla: 'DAD-180', subject: 'DERECHO ADMINISTRATIVO', areaCode: '62' },
      '01056': { sigla: 'DPE-260', subject: 'DERECHO PENAL II', areaCode: '62' },
      '01057': { sigla: 'DPC-340', subject: 'DERECHO PROCESAL CIVIL', areaCode: '62' },
      '01058': { sigla: 'DLA-210', subject: 'DERECHO LABORAL Y SUS PROCEDIMIENTOS', areaCode: '62' },
      '01059': { sigla: 'DTF-200', subject: 'DERECHO TRIBUTARIO Y FISCAL', areaCode: '62' },
      '01060': { sigla: 'DAP-410', subject: 'DERECHO AGRARIO Y SUS PROCEDIMIENTOS', areaCode: '62' },
      '01061': { sigla: 'DCF-470', subject: 'CLINICA FORENSE I', areaCode: '62' },
      '01062': { sigla: 'DAE-450', subject: 'DERECHO AMBIENTAL ECOLOGICO', areaCode: '62' },
      '01063': { sigla: 'DMH-420', subject: 'DERECHO MINERO E HIDROCARBURO', areaCode: '62' },
      '01064': { sigla: 'DSS-220', subject: 'DERECHO DE SEGURIDAD SOCIAL', areaCode: '62' },
      '01065': { sigla: 'DPP-270', subject: 'DERECHO PROCESAL PENAL', areaCode: '62' },
      '01066': { sigla: 'DFA-430', subject: 'DERECHO DE FAMILIA Y DEL MENOR', areaCode: '62' },
      '01067': { sigla: 'DCF-550', subject: 'CLINICA FORENSE II', areaCode: '62' },
      '01069': { sigla: 'DIP-390', subject: 'DERECHO INTERNACIONAL PUBLICO', areaCode: '62' },
      '01070': { sigla: 'DPR-330', subject: 'DERECHO PROBATORIO', areaCode: '62' },
      '01071': { sigla: 'DIP-400', subject: 'DERECHO INTERNACIONAL PRIVADO', areaCode: '62' },
      '01072': { sigla: 'DAD-490', subject: 'DERECHO ADUANERO', areaCode: '62' },
      '01073': { sigla: 'DTG-560', subject: 'TRABAJO DE GRADO I', areaCode: '62' },
      '01074': { sigla: 'DBA-520', subject: 'DERECHO BANCARIO Y FINANCIERO', areaCode: '62' },
      '01076': { sigla: 'DCI-530', subject: 'COMERCIO INTERNACIONAL', areaCode: '62' },
      '01078': { sigla: 'DIN-480', subject: 'DERECHO DE INTEGRACION', areaCode: '62' },
      '01080': { sigla: 'CID-410', subject: 'CONTRATOS INTERNACIONALES', areaCode: '62' },
      '01107': { sigla: 'DER-100', subject: 'DERECHO ROMANO', areaCode: '62' },
      '01108': { sigla: 'DER-110', subject: 'INTRODUCCION AL DERECHO', areaCode: '62' },
      '01110': { sigla: 'INV-100', subject: 'METODOLOGIA DE LA INVESTIGACION I', areaCode: '62' },
      '01112': { sigla: 'DER-200', subject: 'DERECHO CIVIL I', areaCode: '62' },
      '01113': { sigla: 'DER-300', subject: 'DERECHO CONSTITUCIONAL', areaCode: '62' },
      '01114': { sigla: 'DER-130', subject: 'FILOSOFIA DEL DERECHO', areaCode: '62' },
      '01115': { sigla: 'DER-400', subject: 'CRIMINOLOGIA', areaCode: '62' },
      '01116': { sigla: 'DER-140', subject: 'ECONOMIA POLITICA', areaCode: '62' },
      '01117': { sigla: 'DER-210', subject: 'DERECHO CIVIL II (DERECHOS REALES)', areaCode: '62' },
      '01118': { sigla: 'DER-310', subject: 'DERECHO ADMINISTRATIVO', areaCode: '62' },
      '01119': { sigla: 'DER-150', subject: 'ETICA Y ORATORIA FORENSE', areaCode: '62' },
      '01120': { sigla: 'DER-410', subject: 'DERECHO PENAL I', areaCode: '62' },
      '01121': { sigla: 'DER-160', subject: 'SOCIOLOGIA DEL DERECHO', areaCode: '62' },
      '01122': { sigla: 'DER-220', subject: 'DERECHO CIVIL III (OBLIGACIONES)', areaCode: '62' },
      '01123': { sigla: 'DER-320', subject: 'DERECHO TRIBUTARIO Y FISCAL', areaCode: '62' },
      '01124': { sigla: 'DER-600', subject: 'DERECHO INTERNACIONAL PUBLICO', areaCode: '62' },
      '01125': { sigla: 'DER-420', subject: 'DERECHO PENAL II', areaCode: '62' },
      '01126': { sigla: 'DER-330', subject: 'DERECHO ORGANICO, JUDICIAL Y DEL MINISTERIO PUBLICO', areaCode: '62' },
      '01127': { sigla: 'DER-230', subject: 'DERECHO CIVIL IV (CONTRATOS)', areaCode: '62' },
      '01128': { sigla: 'DER-340', subject: 'DERECHO ADUANERO', areaCode: '62' },
      '01129': { sigla: 'DER-610', subject: 'DERECHO INTERNACIONAL PRIVADO', areaCode: '62' },
      '01130': { sigla: 'DER-430', subject: 'MEDICINA LEGAL', areaCode: '62' },
      '01131': { sigla: 'DER-500', subject: 'DERECHO COMERCIAL I', areaCode: '62' },
      '01132': { sigla: 'DER-240', subject: 'DERECHO CIVIL V (SUCESIONES)', areaCode: '62' },
      '01133': { sigla: 'DER-350', subject: 'DERECHO MINERO E HIDROCARBUROS', areaCode: '62' },
      '01134': { sigla: 'DER-620', subject: 'DERECHO DE INTEGRACION', areaCode: '62' },
      '01135': { sigla: 'DER-440', subject: 'DERECHO PROCESAL PENAL', areaCode: '62' },
      '01136': { sigla: 'DER-510', subject: 'DERECHO COMERCIAL II', areaCode: '62' },
      '01137': { sigla: 'DER-250', subject: 'DERECHO PROBATORIO', areaCode: '62' },
      '01138': { sigla: 'DER-360', subject: 'DERECHO LABORAL Y SUS PROCEDIMIENTOS', areaCode: '62' },
      '01139': { sigla: 'DER-630', subject: 'COMERCIO INTERNACIONAL', areaCode: '62' },
      '01140': { sigla: 'DER-450', subject: 'CLINICA FORENSE I', areaCode: '62' },
      '01141': { sigla: 'DER-520', subject: 'DERECHO BANCARIO Y FINANCIERO', areaCode: '62' },
      '01142': { sigla: 'DER-260', subject: 'DERECHO PROCESAL CIVIL', areaCode: '62' },
      '01143': { sigla: 'DER-370', subject: 'DERECHO DE SEGURIDAD SOCIAL', areaCode: '62' },
      '01144': { sigla: 'DER-640', subject: 'CONTRATOS INTERNACIONALES', areaCode: '62' },
      '01145': { sigla: 'INV-110', subject: 'METODOLOGIA DE LA INVESTIGACION II', areaCode: '62' },
      '01146': { sigla: 'DER-530', subject: 'RESOLUCION ALTERNATIVA DE CONFLICTOS', areaCode: '62' },
      '01147': { sigla: 'DER-270', subject: 'CLINICA FORENSE II', areaCode: '62' },
      '01148': { sigla: 'DER-380', subject: 'DERECHO PROCESAL CONSTITUCIONAL', areaCode: '62' },
      '01149': { sigla: 'DER-540', subject: 'DERECHO INFORMATICO', areaCode: '62' },
      '01150': { sigla: 'INV-120', subject: 'TRABAJO DE GRADO I', areaCode: '62' },
      '01151': { sigla: 'DER-550', subject: 'ARBITRAJE INTERNACIONAL', areaCode: '62' },
      '01152': { sigla: 'DER-280', subject: 'DERECHO DE FAMILIA Y MENOR', areaCode: '62' },
      '01153': { sigla: 'DER-390', subject: 'DERECHO AGRARIO Y SUS PROCEDIMIENTOS', areaCode: '62' },
      '01154': { sigla: 'DER-395', subject: 'DERECHO AMBIENTAL Y ECOLOGICO', areaCode: '62' },
      '01155': { sigla: 'INV-130', subject: 'TRABAJO DE GRADO II', areaCode: '62' },
      '01156': { sigla: 'INV-140', subject: 'PRACTICA PROFESIONAL', areaCode: '62' },
      '01157': { sigla: 'DER-560', subject: 'DERECHO COOPERATIVO', areaCode: '62' },
      '01158': { sigla: 'DER-305', subject: 'DERECHO MILITAR', areaCode: '62' },
      '01159': { sigla: 'DER-315', subject: 'DERECHO POLICIAL', areaCode: '62' },
      '01160': { sigla: 'DER-570', subject: 'DERECHO DE MERCADOS DE CAPITALES', areaCode: '62' },
      '01161': { sigla: 'DER-580', subject: 'DERECHO MERCANTIL INTERNACIONAL', areaCode: '62' },
      '01162': { sigla: 'DER-590', subject: 'DERECHO DE SOCIEDADES COMERCIALES', areaCode: '62' },
      '03020': { sigla: 'DCO-301', subject: 'CONSTITUCIÓN Y CIUDADANÍA', areaCode: '62' },
      '03040': { sigla: 'DCM-300', subject: 'DERECHO COMERCIAL I', areaCode: '62' },
      '03041': { sigla: 'DCM-300', subject: 'DERECHO COMERCIAL I', areaCode: '62' },
      '03050': { sigla: 'DSO-300', subject: 'DERECHO LABORAL', areaCode: '62' },
      '03051': { sigla: 'DSO-300', subject: 'DERECHO LABORAL', areaCode: '62' },
      '03235': { sigla: 'DCO-311', subject: 'LEGISLACION INDUSTRIAL', areaCode: '62' },
      '03366': { sigla: 'DFO-300', subject: 'INTRODUCCIÓN AL DERECHO', areaCode: '62' },
      '03367': { sigla: 'DPE-300', subject: 'CRIMINOLOGÍA', areaCode: '62' },
      '03368': { sigla: 'DCI-300', subject: 'DERECHO ROMANO', areaCode: '62' },
      '03369': { sigla: 'DCI-301', subject: 'DERECHO CIVIL I', areaCode: '62' },
      '03370': { sigla: 'DCO-300', subject: 'TEORIA DEL ESTADO', areaCode: '62' },
      '03371': { sigla: 'DFO-301', subject: 'SOCIOLOGÍA DEL DERECHO', areaCode: '62' },
      '03372': { sigla: 'DFO-308', subject: 'ETICA', areaCode: '62' },
      '03373': { sigla: 'DFO-309', subject: 'ECONOMÍA POLÍTICA', areaCode: '62' },
      '03374': { sigla: 'DPE-301', subject: 'DERECHO PENAL I', areaCode: '62' },
      '03375': { sigla: 'DCI-302', subject: 'DERECHO CIVIL II', areaCode: '62' },
      '03376': { sigla: 'DCI-303', subject: 'DERECHO CIVIL III', areaCode: '62' },
      '03377': { sigla: 'DPE-302', subject: 'DERECHO PENAL II', areaCode: '62' },
      '03378': { sigla: 'DFO-302', subject: 'FILOSOFIA DEL DERECHO', areaCode: '62' },
      '03380': { sigla: 'DCO-302', subject: 'DERECHO ADMINISTRATIVO', areaCode: '62' },
      '03381': { sigla: 'DCI-304', subject: 'DERECHO CIVIL IV', areaCode: '62' },
      '03382': { sigla: 'DPE-303', subject: 'MEDICINA FORENSE', areaCode: '62' },
      '03383': { sigla: 'DCO-303', subject: 'DERECHO TRIBUTARIO', areaCode: '62' },
      '03384': { sigla: 'DIN-300', subject: 'DERECHO INTERNACIONAL PÚBLICO', areaCode: '62' },
      '03385': { sigla: 'DCO-308', subject: 'DERECHO ORGANICO Y DEL MINISTERIO PUBLICO', areaCode: '62' },
      '03386': { sigla: 'DCM-301', subject: 'DERECHO COMERCIAL II', areaCode: '62' },
      '03387': { sigla: 'DCI-305', subject: 'DERECHO CIVIL V', areaCode: '62' },
      '03388': { sigla: 'DCO-310', subject: 'DERECHO MINERO Y DE HIDROCARBUROS', areaCode: '62' },
      '03389': { sigla: 'DCO-305', subject: 'DERECHO AGRARIO', areaCode: '62' },
      '03390': { sigla: 'DCO-304', subject: 'DERECHO ADUANERO', areaCode: '62' },
      '03391': { sigla: 'DIN-301', subject: 'DERECHO INTERNACIONAL PRIVADO', areaCode: '62' },
      '03392': { sigla: 'DCM-302', subject: 'DERECHO BANCARIO', areaCode: '62' },
      '03393': { sigla: 'DIN-302', subject: 'DERECHO DE INTEGRACIÓN', areaCode: '62' },
      '03394': { sigla: 'DCI-309', subject: 'DERECHO DE FAMILIA Y DEL MENOR', areaCode: '62' },
      '03395': { sigla: 'DCI-306', subject: 'DERECHO PROCESAL CIVIL I', areaCode: '62' },
      '03396': { sigla: 'DPE-304', subject: 'DERECHO PROCESAL PENAL I', areaCode: '62' },
      '03397': { sigla: 'DCO-306', subject: 'DEFENSA LEGAL DEL ESTADO', areaCode: '62' },
      '03398': { sigla: 'DCO-307', subject: 'DERECHO PROCESAL CONSTITUCIONAL', areaCode: '62' },
      '03399': { sigla: 'DEL-300', subject: 'ELECTIVA I (DERECHO)', areaCode: '62' },
      '03400': { sigla: 'DCI-307', subject: 'DERECHO PROCESAL CIVIL II', areaCode: '62' },
      '03401': { sigla: 'DPE-305', subject: 'DERECHO PROCESAL PENAL II', areaCode: '62' },
      '03402': { sigla: 'DIN-303', subject: 'RESOLUCIÓN ALTERNATIVA DE CONFLICTOS', areaCode: '62' },
      '03403': { sigla: 'INV-301', subject: 'METODOLOGÍA DE LA INVESTIGACIÓN APLICADA', areaCode: '62' },
      '03404': { sigla: 'DSO-301', subject: 'DERECHO DE LA SEGURIDAD SOCIAL', areaCode: '62' },
      '03405': { sigla: 'DCM-303', subject: 'DERECHO INFORMÁTICO', areaCode: '62' },
      '03406': { sigla: 'DEL-301', subject: 'ELECTIVA II', areaCode: '62' },
      '03407': { sigla: 'DCI-308', subject: 'DERECHO PROCESAL CIVIL III', areaCode: '62' },
      '03408': { sigla: 'DPE-306', subject: 'DERECHO PROCESAL PENAL III', areaCode: '62' },
      '03409': { sigla: 'DFO-307', subject: 'TALLER DE GRADUACIÓN (DERECHO)', areaCode: '62' },
      '03410': { sigla: 'DEL-302', subject: 'ELECTIVA III (DERECHO)', areaCode: '62' },
      '03412': { sigla: 'RBA-332', subject: 'CIENCIAS POLÍTICAS', areaCode: '62' },
      '03551': { sigla: 'TDCO-30', subject: 'CONSTITUCIÓN Y CIUDADANIA TEC', areaCode: '62' },
      '03554': { sigla: 'TDCO-31', subject: 'LEGISLACIÓN INDUSTRIAL TEC', areaCode: '62' },
      '03620': { sigla: 'TDCO-31', subject: 'LEGISLACIÓN PARA INGENIEROS TEC', areaCode: '62' },
      '03797': { sigla: 'DCI-300', subject: 'DERECHO ROMANO', areaCode: '62' },
      '03798': { sigla: 'DFO-300', subject: 'INTRODUCCIÓN AL DERECHO', areaCode: '62' },
      '03800': { sigla: 'DPE-300', subject: 'CRIMINOLOGÍA', areaCode: '62' },
      '03801': { sigla: 'DCI-301', subject: 'DERECHO CIVIL I', areaCode: '62' },
      '03802': { sigla: 'DCO-300', subject: 'TEORÍA DEL ESTADO', areaCode: '62' },
      '03803': { sigla: 'DFO-301', subject: 'ÉTICA', areaCode: '62' },
      '03804': { sigla: 'DCI-302', subject: 'DERECHO CIVIL II', areaCode: '62' },
      '03805': { sigla: 'DPE-301', subject: 'DERECHO PENAL I', areaCode: '62' },
      '03806': { sigla: 'DCO-302', subject: 'DERECHO ADMINISTRATIVO', areaCode: '62' },
      '03807': { sigla: 'DCI-303', subject: 'DERECHO CIVIL III', areaCode: '62' },
      '03808': { sigla: 'DPE-302', subject: 'DERECHO PENAL II', areaCode: '62' },
      '03809': { sigla: 'DCO-303', subject: 'DERECHO ÓRGANICO Y DEL MINISTERIO PÚBLICO', areaCode: '62' },
      '03810': { sigla: 'DCM-300', subject: 'DERECHO COMERCIAL I', areaCode: '62' },
      '03811': { sigla: 'DCI-304', subject: 'DERECHO CIVIL IV', areaCode: '62' },
      '03812': { sigla: 'DCO-304', subject: 'DERECHO TRIBUTARIO', areaCode: '62' },
      '03813': { sigla: 'DIN-300', subject: 'DERECHO INTERNACIONAL PÚBLICO', areaCode: '62' },
      '03814': { sigla: 'DPE-303', subject: 'MEDICINA FORENSE', areaCode: '62' },
      '03815': { sigla: 'DCM-301', subject: 'DERECHO COMERCIAL II', areaCode: '62' },
      '03816': { sigla: 'DCI-305', subject: 'DERECHO CIVIL V', areaCode: '62' },
      '03817': { sigla: 'DPE-304', subject: 'DERECHO PROCESAL PENAL I', areaCode: '62' },
      '03818': { sigla: 'DIN-301', subject: 'DERECHO INTERNACIONAL PRIVADO', areaCode: '62' },
      '03819': { sigla: 'DSO-300', subject: 'DERECHO LABORAL', areaCode: '62' },
      '03820': { sigla: 'DCI-306', subject: 'DERECHO PROCESAL CIVIL I', areaCode: '62' },
      '03821': { sigla: 'DPE-305', subject: 'DERECHO PROCESAL PENAL II', areaCode: '62' },
      '03822': { sigla: 'DCO-305', subject: 'DEFENSA LEGAL DEL ESTADO', areaCode: '62' },
      '03823': { sigla: 'DIN-302', subject: 'RESOLUCIÓN ALTERNATIVA DE CONFLICTOS', areaCode: '62' },
      '03824': { sigla: 'DCI-307', subject: 'DERECHO PROCESAL CIVIL II', areaCode: '62' },
      '03825': { sigla: 'DCO-306', subject: 'DERECHO ADUANERO', areaCode: '62' },
      '03826': { sigla: 'DCO-305', subject: 'DERECHO AGRARIO', areaCode: '62' },
      '03827': { sigla: 'DCI-308', subject: 'DERECHO DE FAMILIA Y DEL MENOR', areaCode: '62' },
      '03828': { sigla: 'DCO-307', subject: 'DERECHO PROCESAL CONSTITUCIONAL', areaCode: '62' },
      '03829': { sigla: 'DCO-308', subject: 'DERECHO MINERO Y DE HIDROCARBUROS', areaCode: '62' },
      '03830': { sigla: 'DSO-301', subject: 'DERECHO DE LA SEGURIDAD SOCIAL', areaCode: '62' },
      '03831': { sigla: 'DFO-302', subject: 'TALLER DE GRADUACIÓN (DERECHO)', areaCode: '62' },
      '03966': { sigla: 'DCO-301', subject: 'CONSTITUCIÓN Y CIUDADANÍA', areaCode: '62' },
      '04012': { sigla: 'GVE-104', subject: 'VALORES Y ÉTICA', areaCode: '62' },
      '04021': { sigla: 'TDI-111', subject: 'DERECHO E INDUSTRIA', areaCode: '62' },
      '04059': { sigla: 'DCR-106', subject: 'CRIMINOLOGÍA', areaCode: '62' },
      '04060': { sigla: 'DDR-105', subject: 'DERECHO ROMANO', areaCode: '62' },
      '04061': { sigla: 'DID-107', subject: 'INTRODUCCIÓN AL DERECHO', areaCode: '62' },
      '04062': { sigla: 'GDE-111', subject: 'DERECHO EMPRESARIAL', areaCode: '62' },
      '20159': { sigla: 'RCP-220', subject: 'ARBITRAJE INTERNACIONAL', areaCode: '62' },
      '20187': { sigla: 'RCP-240', subject: 'CORTE INTERNACIONAL DE JUSTICIA', areaCode: '62' },
      '20188': { sigla: 'FOG-300', subject: 'ETICA PROFESIONAL', areaCode: '62' },
      '20192': { sigla: 'DOJ-190', subject: 'DERECHO ORGANICO Y JUDICIAL U DEL MINISTERIO PUBLICO', areaCode: '62' },
      '20245': { sigla: 'DIP-100', subject: 'INTRODUCCION AL DERECHO', areaCode: '62' },
      '20246': { sigla: 'INV-103', subject: 'METODOLOGIA DE LA INVESTIGACION I', areaCode: '62' },
      '20247': { sigla: 'RIN-130', subject: 'CIENCIAS POLITICAS', areaCode: '62' },
      '20248': { sigla: 'DIP-160', subject: 'DERECHO CONSTITUCIONAL', areaCode: '62' },
      '20257': { sigla: 'FSE-370', subject: 'SEMINARIO ESPECIAL 3', areaCode: '62' },
      '20271': { sigla: 'DPR-330', subject: 'DERECHO INFORMATICO', areaCode: '62' },

      // 64 - ELECTRONICA
      '00032': { sigla: 'TEL-110', subject: 'ARQUITECTURA DE COMPUTADORAS', areaCode: '64' },
      '00050': { sigla: 'TEL-130', subject: 'CIRCUITOS ELECTRICOS I', areaCode: '64' },
      '00051': { sigla: 'TEL-140', subject: 'CIRCUITOS ELECTRICOS II', areaCode: '64' },
      '00052': { sigla: 'TEL-150', subject: 'CONTROL AUTOMATICO I', areaCode: '64' },
      '00053': { sigla: 'TEL-160', subject: 'CONTROL AUTOMATICO II', areaCode: '64' },
      '00128': { sigla: 'TEL-170', subject: 'ELECTRONICA I', areaCode: '64' },
      '00130': { sigla: 'TEL-180', subject: 'ELECTRONICA II', areaCode: '64' },
      '00131': { sigla: 'TEL-190', subject: 'ELECTRONICA III', areaCode: '64' },
      '00132': { sigla: 'TEL-200', subject: 'ELECTRONICA INDUSTRIAL', areaCode: '64' },
      '00247': { sigla: 'MIC-804', subject: 'MICROCONTROLADORES', areaCode: '64' },
      '00251': { sigla: 'TEL-230', subject: 'MICROPROCESADORES', areaCode: '64' },
      '00291': { sigla: 'TEL-240', subject: 'SEMINARIO DE ELECTRONICA', areaCode: '64' },
      '00292': { sigla: 'TTE-140', subject: 'SEMINARIO DE GRADO II', areaCode: '64' },
      '00293': { sigla: 'TTE-110', subject: 'SEMINARIO DE GRADO I', areaCode: '64' },
      '00306': { sigla: 'TEL-250', subject: 'SISTEMAS DIGITALES I', areaCode: '64' },
      '00319': { sigla: 'TEL-270', subject: 'TALLER DE ELECTRONICA I', areaCode: '64' },
      '00320': { sigla: 'TEL-280', subject: 'TALLER DE ELECTRONICA II', areaCode: '64' },
      '00583': { sigla: 'ELT-100', subject: 'INTRODUCCION ELECTRONICA', areaCode: '64' },
      '00588': { sigla: 'ELT-110', subject: 'SISTEMAS DIGITALES I', areaCode: '64' },
      '00698': { sigla: 'TEL-260', subject: 'SISTEMAS DIGITALES II', areaCode: '64' },
      '00702': { sigla: 'TEX-270', subject: 'SIMULACION Y MODELOS', areaCode: '64' },
      '00913': { sigla: 'EXT-190', subject: 'SIMULACION Y MODELOS', areaCode: '64' },
      '00936': { sigla: 'ELT-120', subject: 'CIRCUITOS ELECTRICOS I', areaCode: '64' },
      '00938': { sigla: 'ELT-140', subject: 'SISTEMAS DIGITALES II', areaCode: '64' },
      '00942': { sigla: 'ELT-160', subject: 'ELECTRONICA II', areaCode: '64' },
      '00944': { sigla: 'ELT-170', subject: 'CIRCUITOS ELECTRICOS II', areaCode: '64' },
      '00947': { sigla: 'ELT-180', subject: 'MICROPROCESADORES', areaCode: '64' },
      '00948': { sigla: 'ELT-190', subject: 'ELECTRONICA III', areaCode: '64' },
      '00950': { sigla: 'ELT-200', subject: 'ARQUITECTURA DE COMPUTADORAS', areaCode: '64' },
      '00951': { sigla: 'ELT-210', subject: 'ELECTRONICA POTENCIA', areaCode: '64' },
      '00952': { sigla: 'ELT-220', subject: 'AUTOMATIZACION I', areaCode: '64' },
      '00965': { sigla: 'ELT-230', subject: 'TALLER ELECTRONICO', areaCode: '64' },
      '00966': { sigla: 'ELT-240', subject: 'AUTOMATIZACION II', areaCode: '64' },
      '00967': { sigla: 'ELT-250', subject: 'AUTOMATIZACION III', areaCode: '64' },
      '00996': { sigla: 'PRT-120', subject: 'SEMINARIO DE GRADO', areaCode: '64' },
      '01000': { sigla: 'ETR-130', subject: 'GESTION DE MANTENIMIENTO DE INSTALACIONES', areaCode: '64' },
      '01008': { sigla: 'ELT-130', subject: 'ELECTRONICA I', areaCode: '64' },
      '01027': { sigla: 'ELT-150', subject: 'INSTRUMENTACION Y MEDICIONES ELECTRONICAS', areaCode: '64' },
      '01190': { sigla: 'COM-733', subject: 'ELECTIVA III (EMPRENDEDOR I)', areaCode: '64' },
      '01191': { sigla: 'COM-734', subject: 'ELECTIVA I (EMPRENDEDOR)', areaCode: '64' },
      '03325': { sigla: 'EEA-300', subject: 'INTRODUCCIÓN A LA ELECTRÓNICA', areaCode: '64' },
      '03327': { sigla: 'EEA-302', subject: 'ELECTRÓNICA ANALÓGICA I', areaCode: '64' },
      '03329': { sigla: 'EED-300', subject: 'ELECTRÓNICA DIGITAL', areaCode: '64' },
      '03331': { sigla: 'EEA-304', subject: 'ANÁLISIS DE SEÑALES', areaCode: '64' },
      '03348': { sigla: 'EEA-303', subject: 'ELECTRÓNICA ANALÓGICA II', areaCode: '64' },
      '03349': { sigla: 'EAU-300', subject: 'TEORIA DE CONTROL I', areaCode: '64' },
      '03350': { sigla: 'EEA-305', subject: 'ELECTRÓNICA DE POTENCIA', areaCode: '64' },
      '03351': { sigla: 'EAU-301', subject: 'TEORIA DE CONTROL II', areaCode: '64' },
      '03352': { sigla: 'EAU-302', subject: 'INSTRUMENTACIÓN Y COMUNICACIONES INDUSTRIALES', areaCode: '64' },
      '03353': { sigla: 'EED-301', subject: 'SISTEMAS DIGITALES PROGRAMABLES', areaCode: '64' },
      '03354': { sigla: 'EAU-303', subject: 'ELECTRICIDAD Y AUTOMATISMOS', areaCode: '64' },
      '03355': { sigla: 'EED-304', subject: 'INGENIERIA BIOMÉDICA', areaCode: '64' },
      '03356': { sigla: 'EED-302', subject: 'MICROPROCESADORES Y MICROCONTROLADORES', areaCode: '64' },
      '03357': { sigla: 'EED-306', subject: 'ELECTIVA I (ELECTRÓNICA)', areaCode: '64' },
      '03358': { sigla: 'EAU-304', subject: 'SISTEMAS DE CONTROL DISTRIBUIDO', areaCode: '64' },
      '03359': { sigla: 'EED-305', subject: 'EQUIPAMIENTO BIOMÉDICO', areaCode: '64' },
      '03360': { sigla: 'EAU-305', subject: 'ROBÓTICA', areaCode: '64' },
      '03361': { sigla: 'EED-303', subject: 'TALLER DE MICROCONTROLADORES', areaCode: '64' },
      '03362': { sigla: 'EED-307', subject: 'ELECTIVA II (ELECTRÓNICA)', areaCode: '64' },
      '03363': { sigla: 'EAU-306', subject: 'TALLER DE AUTOMATIZACIÓN', areaCode: '64' },
      '03364': { sigla: 'EED-308', subject: 'ELECTIVA III (ELECTRÓNICA)', areaCode: '64' },
      '20265': { sigla: 'DSE-470', subject: 'SEMINARIO ESPECIAL 4', areaCode: '64' },
      '20499': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '64' },
      '22805': { sigla: 'MET-110', subject: 'METEOROLOGÍA BÁSICA', areaCode: '64' },
      '22808': { sigla: 'MET-113', subject: 'RIESGO Y VULNERABILIDAD DEL CAMBIO CLIMÁTICO', areaCode: '64' },
      '28736': { sigla: 'COM-733', subject: 'ELECTIVA III', areaCode: '64' },

      // 65 - IDIOMAS
      '00167': { sigla: 'ALG-100', subject: 'LENGUAJE', areaCode: '65' },
      '20171': { sigla: 'IGT-100', subject: 'INGLES TECNICO I', areaCode: '65' },
      '20177': { sigla: 'IGT-200', subject: 'INGLES TECNICO II', areaCode: '65' },
      '20194': { sigla: 'LIN-001', subject: 'INGLES I', areaCode: '65' },
      '20195': { sigla: 'FOG-001', subject: 'EXPRESION ORAL Y ESCRITA', areaCode: '65' },
      '20199': { sigla: 'LIN-002', subject: 'INGLES II', areaCode: '65' },
      '20214': { sigla: 'CLT-002', subject: 'CULTURA Y CIVILIZACION ANGLOAMERICANA I', areaCode: '65' },
      '20237': { sigla: 'TRD-001', subject: 'INTRODUCCION A LA TRADUCCION', areaCode: '65' },
      '20238': { sigla: 'TRD-002', subject: 'TALLER DE TRADUCCION I', areaCode: '65' },
      '20239': { sigla: 'TRD-003', subject: 'TALLER DE TRADUCCION II', areaCode: '65' },
      '20240': { sigla: 'PRC-001', subject: 'PRACTICA DOCENTE I', areaCode: '65' },
      '20241': { sigla: 'PRC-002', subject: 'PRACTICA DOCENTE II', areaCode: '65' },

      // 68 - FINANCIERA
      '00014': { sigla: 'AMF-260', subject: 'MATEMATICAS 260', areaCode: '68' },
      '00213': { sigla: 'AIM-120', subject: 'MATEMATICAS 120', areaCode: '68' },
      '00219': { sigla: 'ACA-140', subject: 'MATEMATICA 140', areaCode: '68' },
      '00381': { sigla: 'AFI-270', subject: 'FINANZAS 270', areaCode: '68' },
      '00441': { sigla: 'AFI-280', subject: 'FINANZAS 280', areaCode: '68' },
      '00442': { sigla: 'APR-290', subject: 'PRESUPUESTO', areaCode: '68' },
      '00449': { sigla: 'AFI-290', subject: 'FINANZAS 290', areaCode: '68' },
      '00452': { sigla: 'AEP-300', subject: 'PROYECTOS 300', areaCode: '68' },
      '00487': { sigla: 'MAT-103', subject: 'MATEMATICA', areaCode: '68' },
      '00703': { sigla: 'AFP-340', subject: 'FINANZAS 340', areaCode: '68' },
      '00800': { sigla: 'FIN-310', subject: 'MATEMATICA FINANCIERA', areaCode: '68' },
      '00827': { sigla: 'CON-260', subject: 'ANALISIS DE ESTADOS FINANCIEROS', areaCode: '68' },
      '00833': { sigla: 'FIN-320', subject: 'DECISIONES FINANCIERAS OPERATIVAS', areaCode: '68' },
      '00838': { sigla: 'FIN-330', subject: 'EVALUACION FINANCIERA DE INVERSIONES', areaCode: '68' },
      '00839': { sigla: 'FIN-340', subject: 'DECISIONES FINANCIERAS ESTRATEGICAS', areaCode: '68' },
      '00843': { sigla: 'PRO-710', subject: 'DISEÑO Y EVALUACION DE PROYECTOS', areaCode: '68' },
      '00851': { sigla: 'FIN-360', subject: 'INSTITUCIONES Y MERCADOS FINANCIEROS', areaCode: '68' },
      '00853': { sigla: 'FIN-350', subject: 'FINANZAS INTERNACIONALES', areaCode: '68' },
      '00885': { sigla: 'FIN-370', subject: 'PRESUPUESTO', areaCode: '68' },
      '00888': { sigla: 'EMP-210', subject: 'PRESUPUESTO Y COSTO', areaCode: '68' },
      '00895': { sigla: 'EMP-200', subject: 'ADMINISTRACION FINANCIERA', areaCode: '68' },
      '00978': { sigla: 'CST-430', subject: 'COSTOS PARA LA TOMA DE DECISIONES', areaCode: '68' },
      '01002': { sigla: 'EXT-240', subject: 'MATEMATICAS FINANCIERAS', areaCode: '68' },
      '01003': { sigla: 'FOE-160', subject: 'ECONOMIA FINANCIERA', areaCode: '68' },
      '01004': { sigla: 'FIN-325', subject: 'INGENIERIA FINANCIERA', areaCode: '68' },
      '01005': { sigla: 'FIN-380', subject: 'TALLER DE FINANZAS', areaCode: '68' },
      '03026': { sigla: 'FIN-300', subject: 'MATEMÁTICA FINANCIERA', areaCode: '68' },
      '03027': { sigla: 'FIN-300', subject: 'MATEMÁTICA FINANCIERA', areaCode: '68' },
      '03038': { sigla: 'FCO-303', subject: 'ANÁLISIS DE ESTADOS FINANCIEROS', areaCode: '68' },
      '03039': { sigla: 'FCO-303', subject: 'ANÁLISIS DE ESTADOS FINANCIEROS', areaCode: '68' },
      '03052': { sigla: 'FIN-301', subject: 'FINANZAS I', areaCode: '68' },
      '03053': { sigla: 'FIN-301', subject: 'FINANZAS I', areaCode: '68' },
      '03062': { sigla: 'FIN-302', subject: 'FINANZAS II', areaCode: '68' },
      '03063': { sigla: 'FIN-302', subject: 'FINANZAS II', areaCode: '68' },
      '03067': { sigla: 'FIN-304', subject: 'PRESUPUESTO EMPRESARIAL', areaCode: '68' },
      '03068': { sigla: 'FIN-304', subject: 'PRESUPUESTO EMPRESARIAL', areaCode: '68' },
      '03069': { sigla: 'FIN-303', subject: 'FINANZAS III', areaCode: '68' },
      '03070': { sigla: 'FIN-303', subject: 'FINANZAS III', areaCode: '68' },
      '03080': { sigla: 'FEC-303', subject: 'DISEÑO Y EVALUACION DE PROYECTOS', areaCode: '68' },
      '03081': { sigla: 'FEC-303', subject: 'DISEÑO Y EVALUACION DE PROYECTOS', areaCode: '68' },
      '03082': { sigla: 'ADS-306', subject: 'SIMULACION DE NEGOCIOS', areaCode: '68' },
      '03107': { sigla: 'FIN-306', subject: 'FINANZAS BANCARIAS', areaCode: '68' },
      '03108': { sigla: 'FIN-304', subject: 'INSTITUCIONES Y MERCADOS FINANCIEROS', areaCode: '68' },
      '03111': { sigla: 'CIF-301', subject: 'ELECTIVA I (ING. FINANCIERA)', areaCode: '68' },
      '03112': { sigla: 'FIN-311', subject: 'FINANZAS PUBLICAS', areaCode: '68' },
      '03113': { sigla: 'FIN-308', subject: 'FINANZAS INTERNACIONALES', areaCode: '68' },
      '03114': { sigla: 'FIN-309', subject: 'MODELACION FINANCIERA', areaCode: '68' },
      '03115': { sigla: 'CIF-302', subject: 'ELECTIVA II (ING.FINANCIERA)', areaCode: '68' },
      '03116': { sigla: 'FIN-310', subject: 'TALLER DE FINANZAS', areaCode: '68' },
      '03117': { sigla: 'CIF-303', subject: 'ELECTIVA III (ING. FINANCIERA)', areaCode: '68' },
      '03538': { sigla: 'FIN-311', subject: 'FINANZAS PÚBLICAS', areaCode: '68' },
      '03540': { sigla: 'FIN-305', subject: 'INSTITUCIONES Y MERCADOS FINANCIEROS', areaCode: '68' },
      '03541': { sigla: 'FIN-306', subject: 'FINANZAS BANCARIAS', areaCode: '68' },
      '03542': { sigla: 'FIN-308', subject: 'FINANZAS INTERNACIONALES', areaCode: '68' },
      '03543': { sigla: 'FIN-309', subject: 'MODELACION FINANCIERA', areaCode: '68' },
      '03544': { sigla: 'FIN-310', subject: 'TALLER DE FINANZAS', areaCode: '68' },
      '03990': { sigla: 'FEC-303', subject: 'DISEÑO Y ELABORACIÓN DE PROYECTOS', areaCode: '68' },
      '04002': { sigla: 'NCB-101', subject: 'CONTABILIDAD BÁSICA', areaCode: '68' },
      '04008': { sigla: 'ECI-110', subject: 'COSTOS I', areaCode: '68' },
      '04019': { sigla: 'FFE-101', subject: 'FINANZAS EMPRESARIALES', areaCode: '68' },
      '04029': { sigla: 'ESN-113', subject: 'SIMULACIÓN DE NEGOCIOS', areaCode: '68' },
      '28737': { sigla: 'FIN-310', subject: 'MATEMATICAS FINANCIERA', areaCode: '68' },
      '28739': { sigla: 'AFI-100', subject: 'ANALISIS FINANCIERO', areaCode: '68' },
      '28740': { sigla: 'DFO-200', subject: 'DECISIONES FINANCIERAS OPERATIVAS', areaCode: '68' },
      '28741': { sigla: 'DFI-300', subject: 'DECISIONES FINANCIERAS DE INVERSION', areaCode: '68' },
      '28742': { sigla: 'DFF-400', subject: 'DECISIONES FINANCIERAS DE FINANCIAMIENTO', areaCode: '68' },
      '28743': { sigla: 'MSF-500', subject: 'MODELACION Y SIMULACION FINANCIERA', areaCode: '68' },
      '28744': { sigla: 'VAL-600', subject: 'VALORACION DE EMPRESAS', areaCode: '68' },

      // 70 - MECANICA
      '00046': { sigla: 'TAU-170', subject: 'CARBURACION E INYECCION ELECTRONICA', areaCode: '70' },
      '00048': { sigla: 'TIN-110', subject: 'CONSTRUCCIONES INDUSTRIALES', areaCode: '70' },
      '00088': { sigla: 'TAU-180', subject: 'DIAGNOSTICO Y AFINACION DE MOTORES', areaCode: '70' },
      '00090': { sigla: 'TME-110', subject: 'DIBUJO TECNICO I', areaCode: '70' },
      '00092': { sigla: 'DIB-302', subject: 'DIBUJO I', areaCode: '70' },
      '00093': { sigla: 'TME-120', subject: 'DIBUJO TECNICO II', areaCode: '70' },
      '00094': { sigla: 'DIB-402', subject: 'DIBUJO II', areaCode: '70' },
      '00203': { sigla: 'TAU-200', subject: 'MANTENIMIENTO COMBUSTIBLES Y LUB.', areaCode: '70' },
      '00208': { sigla: 'TME-150', subject: 'MAQUINARIA DE COMBUSTION INTERNA I', areaCode: '70' },
      '00209': { sigla: 'TME-160', subject: 'MAQUINARIA DE COMBUSTION INTERNA II', areaCode: '70' },
      '00210': { sigla: 'TME-140', subject: 'MAQUINARIA PESADA', areaCode: '70' },
      '00232': { sigla: 'TME-260', subject: 'TECNOLOGIA MECANICA', areaCode: '70' },
      '00233': { sigla: 'TME-130', subject: 'HIDRONEUMATICA', areaCode: '70' },
      '00244': { sigla: 'TME-210', subject: 'METALURGIA', areaCode: '70' },
      '00268': { sigla: 'TME-220', subject: 'PROYECTO DE MAQUINAS', areaCode: '70' },
      '00288': { sigla: 'TME-240', subject: 'RESISTENCIA DE MATERIALES II', areaCode: '70' },
      '00290': { sigla: 'TAU-210', subject: 'SUSPENSION-DIRECCION-FRENOS', areaCode: '70' },
      '00316': { sigla: 'TAU-220', subject: 'TALLER DIESEL', areaCode: '70' },
      '00321': { sigla: 'TAU-240', subject: 'TALLER GASOLINA', areaCode: '70' },
      '00334': { sigla: 'TME-290', subject: 'TERMODINAMICA I', areaCode: '70' },
      '00336': { sigla: 'TME-300', subject: 'TERMODINAMICA II', areaCode: '70' },
      '00337': { sigla: 'TME-310', subject: 'TERMODINAMICA III', areaCode: '70' },
      '00339': { sigla: 'TAU-260', subject: 'TRASMISION Y CAJA DE CAMBIOS', areaCode: '70' },
      '00340': { sigla: 'TTE-160', subject: 'SEMINARIO DE GRADO II', areaCode: '70' },
      '00343': { sigla: 'TTE-130', subject: 'SEMINARIO DE GRADO', areaCode: '70' },
      '00369': { sigla: 'TME-230', subject: 'RESISTENCIA DE MATERIALES I', areaCode: '70' },
      '00370': { sigla: 'TME-190', subject: 'MECANICA DE PRECISION', areaCode: '70' },
      '00466': { sigla: 'TME-200', subject: 'MECANISMOS', areaCode: '70' },
      '00467': { sigla: 'TEX-160', subject: 'ELECTROTECNIA', areaCode: '70' },
      '00469': { sigla: 'TAG-110', subject: 'CULTIVOS AGRICOLAS', areaCode: '70' },
      '00471': { sigla: 'TIN-150', subject: 'INSTALACIONES INDUSTRIALES', areaCode: '70' },
      '00472': { sigla: 'TAG-160', subject: 'RIEGOS', areaCode: '70' },
      '00473': { sigla: 'TAG-120', subject: 'INGENIERIA DE ALIMENTOS', areaCode: '70' },
      '00474': { sigla: 'TAG-150', subject: 'PROCESOS AGRICOLAS', areaCode: '70' },
      '00475': { sigla: 'TAG-130', subject: 'MAQUINARIA AGRICOLA I', areaCode: '70' },
      '00476': { sigla: 'TAG-140', subject: 'MAQUINARIA AGRICOLA II', areaCode: '70' },
      '00505': { sigla: 'TME-180', subject: 'MECANICA DE FLUIDOS', areaCode: '70' },
      '00596': { sigla: 'IND-120', subject: 'DIBUJO TECNICO', areaCode: '70' },
      '00697': { sigla: 'TAU-190', subject: 'ELECTRICIDAD I', areaCode: '70' },
      '03208': { sigla: 'PAT-302', subject: 'DIBUJO TECNICO', areaCode: '70' },
      '03209': { sigla: 'PAT-303', subject: 'DIBUJO TECNICO COMPUTARIZADO', areaCode: '70' },
      '03217': { sigla: 'PPI-301', subject: 'TERMODINAMICA', areaCode: '70' },
      '03218': { sigla: 'MEC-306', subject: 'ESTUDIO DE MATERIALES', areaCode: '70' },
      '03224': { sigla: 'MEC-307', subject: 'TECNOLOGIA MECANICA', areaCode: '70' },
      '03239': { sigla: 'MEC-308', subject: 'CONSTRUCCIONES E INSTALACIONES INDUSTRIALES', areaCode: '70' },
      '03244': { sigla: 'MEC-303', subject: 'MECANICA DE FLUIDOS', areaCode: '70' },
      '03245': { sigla: 'MEC-301', subject: 'MAQUINAS TERMICAS', areaCode: '70' },
      '03246': { sigla: 'MEC-302', subject: 'RESISTENCIA DE MATERIALES', areaCode: '70' },
      '03247': { sigla: 'EEA-301', subject: 'CIRCUITOS ELECTRICOS', areaCode: '70' },
      '03248': { sigla: 'MEC-309', subject: 'ANALISIS DE VIBRACIONES', areaCode: '70' },
      '03249': { sigla: 'MEC-304', subject: 'ELEMENTOS DE MAQUINAS Y MECANISMOS', areaCode: '70' },
      '03250': { sigla: 'MAU-302', subject: 'TRANSMISION Y CAJA DE CAMBIOS', areaCode: '70' },
      '03251': { sigla: 'MAU-301', subject: 'SUSPENSION, DIRECCIÓN Y FRENOS', areaCode: '70' },
      '03252': { sigla: 'MEC-305', subject: 'DISEÑO DE MÁQUINAS', areaCode: '70' },
      '03253': { sigla: 'MAI-301', subject: 'MECÁNICA AGROINDUSTRIAL', areaCode: '70' },
      '03254': { sigla: 'MEI-301', subject: 'ELECTIVA I (MECÁNICA)', areaCode: '70' },
      '03255': { sigla: 'MAU-303', subject: 'GESTIÓN DE TALLER', areaCode: '70' },
      '03256': { sigla: 'MAU-304', subject: 'ELECTRÓNICA ANALÓGICA AUTOMOTRIZ', areaCode: '70' },
      '03257': { sigla: 'MAU-305', subject: 'ELECTRÓNICA DIGITAL AUTOMOTRIZ', areaCode: '70' },
      '03258': { sigla: 'MAI-302', subject: 'MAQUINARIA AGRÍCOLA', areaCode: '70' },
      '03259': { sigla: 'MEI-302', subject: 'ELECTIVA II (MECÁNICA)', areaCode: '70' },
      '03260': { sigla: 'MAU-306', subject: 'TALLER MOTORES', areaCode: '70' },
      '03261': { sigla: 'MAU-307', subject: 'INYECCION ELECTRÓNICA', areaCode: '70' },
      '03262': { sigla: 'MAU-308', subject: 'TALLER ELECTRICIDAD AUTOMOTRIZ', areaCode: '70' },
      '03263': { sigla: 'MAI-303', subject: 'SISTEMAS DE RIEGO', areaCode: '70' },
      '03265': { sigla: 'MEI-303', subject: 'ELECTIVA III (MECÁNICA)', areaCode: '70' },
      '03725': { sigla: 'IMP-115', subject: 'INTRODUCCIÓN AL MANTENIMIENTO BASADO EN CONDICIONES', areaCode: '70' },
      '03726': { sigla: 'DAV-116', subject: 'ANÁLISIS DE VIBRACIONES', areaCode: '70' },
      '03727': { sigla: 'DTI-117', subject: 'TERMOGRAFÍA INFRARROJAS', areaCode: '70' },
      '03728': { sigla: 'TGL-118', subject: 'GESTIÓN DE LUBRICACIÓN INDUSTRIAL Y ANÁLISIS DE ACEITES', areaCode: '70' },
      '03729': { sigla: 'PMS-119', subject: 'PARÁMETROS DE MONITORIZACIÓN DE SISTEMAS CINEMÁTICOS', areaCode: '70' },
      '03730': { sigla: 'CIF-120', subject: 'CAUSAS E IDENTIFICACIÓN DE FALLAS', areaCode: '70' },
      '03999': { sigla: 'TDT-104', subject: 'DIBUJO TÉCNICO', areaCode: '70' },
      '04018': { sigla: 'MTI-201', subject: 'TERMODINÁMICA', areaCode: '70' },
      '20472': { sigla: 'MET-142', subject: 'METODOLOGÍA', areaCode: '70' },

      // 71 - CIENCIAS BASICAS
      '00156': { sigla: 'TEX-170', subject: 'FISICA I', areaCode: '71' },
      '00158': { sigla: 'TEX-180', subject: 'FISICA II', areaCode: '71' },
      '00159': { sigla: 'TEX-190', subject: 'FISICA III', areaCode: '71' },
      '00207': { sigla: 'MAT-301', subject: 'MATEMATICA III', areaCode: '71' },
      '00212': { sigla: 'TEX-110', subject: 'ALGEBRA', areaCode: '71' },
      '00215': { sigla: 'MAT-201', subject: 'CALCULO II', areaCode: '71' },
      '00229': { sigla: 'TEX-120', subject: 'ANALISIS NUMERICO', areaCode: '71' },
      '00276': { sigla: 'TEX-250', subject: 'QUIMICA GENERAL E INORGANICA', areaCode: '71' },
      '00277': { sigla: 'TEX-260', subject: 'QUIMICA ORGANICA', areaCode: '71' },
      '00278': { sigla: 'TEX-200', subject: 'FISICOQUIMICA', areaCode: '71' },
      '00353': { sigla: 'TEX-150', subject: 'CALCULO III', areaCode: '71' },
      '00355': { sigla: 'TEX-130', subject: 'CALCULO I', areaCode: '71' },
      '00356': { sigla: 'TEX-140', subject: 'CALCULO II', areaCode: '71' },
      '00359': { sigla: 'EXT-170', subject: 'ALGEBRA LINEAL', areaCode: '71' },
      '00408': { sigla: 'MAT-100', subject: 'MATEMATICA I (MECANICA)', areaCode: '71' },
      '00436': { sigla: 'TEX-210', subject: 'INTRODUCCION A LAS MATEMATICAS', areaCode: '71' },
      '00499': { sigla: 'MAT-101', subject: 'CALCULO I', areaCode: '71' },
      '00573': { sigla: 'MIN-110', subject: 'MATEMATICA BASICA', areaCode: '71' },
      '00580': { sigla: 'EXT-100', subject: 'ELEMENTOS DE ARITMETICA', areaCode: '71' },
      '00585': { sigla: 'EXT-110', subject: 'ELEMENTOS DE ALGEBRA', areaCode: '71' },
      '00587': { sigla: 'EXT-220', subject: 'FISICA GENERAL', areaCode: '71' },
      '00619': { sigla: 'MAT-101', subject: 'MATEMATICAS I', areaCode: '71' },
      '00620': { sigla: 'MAT-102', subject: 'ALGEBRA I', areaCode: '71' },
      '00623': { sigla: 'MAT-203', subject: 'MATEMATICAS II', areaCode: '71' },
      '00627': { sigla: 'MAT-603', subject: 'ANALISIS NUMERICO', areaCode: '71' },
      '00673': { sigla: 'MAT-301', subject: 'CALCULO III', areaCode: '71' },
      '00685': { sigla: 'MAT-201', subject: 'MATEMATICAS II', areaCode: '71' },
      '00701': { sigla: 'EXT-150', subject: 'MATEMATICAS II', areaCode: '71' },
      '00806': { sigla: 'MIN-120', subject: 'ELEMENTOS DE CALCULO', areaCode: '71' },
      '00809': { sigla: 'EXT-130', subject: 'MATEMATICAS I', areaCode: '71' },
      '00916': { sigla: 'EXT-210', subject: 'QUIMICA', areaCode: '71' },
      '00935': { sigla: 'EXT-140', subject: 'ELECTRICIDAD Y MAGNETISMO', areaCode: '71' },
      '00939': { sigla: 'EXT-200', subject: 'FISICO-QUIMICA', areaCode: '71' },
      '00941': { sigla: 'EXT-160', subject: 'MATEMATICAS SUPERIOR', areaCode: '71' },
      '03014': { sigla: 'BMS-300', subject: 'MATEMÁTICA EMPRESARIAL', areaCode: '71' },
      '03015': { sigla: 'BMS-300', subject: 'MATEMÁTICA EMPRESARIAL', areaCode: '71' },
      '03205': { sigla: 'BMS-300', subject: 'INTRODUCCION A LAS MATEMATICAS', areaCode: '71' },
      '03206': { sigla: 'BFG-300', subject: 'FISICA I', areaCode: '71' },
      '03207': { sigla: 'BQG-300', subject: 'QUIMICA GENERAL E INORGANICA', areaCode: '71' },
      '03210': { sigla: 'BMS-301', subject: 'CALCULO I', areaCode: '71' },
      '03211': { sigla: 'BMA-302', subject: 'ALGEBRA LINEAL', areaCode: '71' },
      '03212': { sigla: 'BFG-301', subject: 'FISICA II', areaCode: '71' },
      '03213': { sigla: 'BQG-301', subject: 'QUIMICA ORGANICA', areaCode: '71' },
      '03214': { sigla: 'BMS-302', subject: 'CALCULO II', areaCode: '71' },
      '03215': { sigla: 'BFG-302', subject: 'ELECTRICIDAD Y MAGNETISMO', areaCode: '71' },
      '03216': { sigla: 'BMS-303', subject: 'ECUACIONES DIFERENCIALES', areaCode: '71' },
      '03328': { sigla: 'BMS-304', subject: 'CÁLCULO III', areaCode: '71' },
      '03330': { sigla: 'BFG-303', subject: 'ÓPTICAS Y ONDAS', areaCode: '71' },
      '03448': { sigla: 'BMS-305', subject: 'MÉTODOS NUMÉRICOS', areaCode: '71' },
      '03552': { sigla: 'TRBA-33', subject: 'METODOLOGIA DE LA INVESTIGACIÓN TECNOLÓGICA', areaCode: '71' },
      '03993': { sigla: 'TMI-201', subject: 'MATEMÁTICA PARA INGENIERÍA', areaCode: '71' },
      '03994': { sigla: 'TFI-102', subject: 'FÍSICA I', areaCode: '71' },
      '03995': { sigla: 'TQG-103', subject: 'QUÍMICA GENERAL E INORGÁNICA', areaCode: '71' },
      '03997': { sigla: 'TQO-115', subject: 'QUÍMICA ORGÁNICA', areaCode: '71' },
      '03998': { sigla: 'TCI-105', subject: 'CALCULO I', areaCode: '71' },
      '04000': { sigla: 'TFI-107', subject: 'FÍSICA II', areaCode: '71' },
      '04004': { sigla: 'TCI-108', subject: 'CALCULO II', areaCode: '71' },
      '04005': { sigla: 'TAL-106', subject: 'ALGEBRA LINEAL', areaCode: '71' },
      '04010': { sigla: 'TED-110', subject: 'ECUACIONES DIFERENCIALES', areaCode: '71' },
      '04015': { sigla: 'GPC-106', subject: 'PENSAMIENTO CRÍTICO E INVESTIGACIÓN', areaCode: '71' },
      '04020': { sigla: 'GIA-107', subject: 'INVESTIGACIÓN ACCIÓN', areaCode: '71' },
      '04049': { sigla: 'EME-201', subject: 'MATEMÁTICA EMPRESARIAL', areaCode: '71' },

      // 79 - ALIMENTOS
      '03991': { sigla: 'LIA-101', subject: 'INTRODUCCIÓN A LA INGENIERÍA DE ALIMENTOS Y NEGOCIOS', areaCode: '79' },
      '04006': { sigla: 'LBC-100', subject: 'BIOLOGÍA CELULAR', areaCode: '79' },
      '04007': { sigla: 'LQA-102', subject: 'QUÍMICA Y ANÁLISIS DE LOS ALIMENTOS', areaCode: '79' },
      '04013': { sigla: 'LMA-103', subject: 'MICROBIOLOGÍA DE ALIMENTOS', areaCode: '79' },
      '04017': { sigla: 'LBA-104', subject: 'BIOQUÍMICA DE ALIMENTOS', areaCode: '79' },
      '04022': { sigla: 'LPI-205', subject: 'PROCESOS EN LA INDUSTRIA ALIMENTARIA', areaCode: '79' },
      '04023': { sigla: 'LTI-106', subject: 'TOXICOLOGÍA E INOCUIDAD', areaCode: '79' },
      '04026': { sigla: 'LTF-109', subject: 'TECNOLOGÍAS DE FRUTAS Y HORTALIZAS', areaCode: '79' },
      '04027': { sigla: 'LTL-112', subject: 'TECNOLOGÍA DE LECHE Y DERIVADOS', areaCode: '79' },
      '04028': { sigla: 'LAF-108', subject: 'ANÁLISIS FISICOQUÍMICO Y SENSORIAL', areaCode: '79' },
      '04031': { sigla: 'LBA-107', subject: 'BIOTECNOLOGÍA DE ALIMENTOS', areaCode: '79' },
      '04032': { sigla: 'GEI-101', subject: 'ELECTIVA I', areaCode: '79' },
      '04033': { sigla: 'LTC-111', subject: 'TECNOLOGÍA DE CEREALES Y DERIVADOS', areaCode: '79' },
      '04034': { sigla: 'LTG-113', subject: 'TECNOLOGÍA DE GRASAS Y ACEITES', areaCode: '79' },
      '04037': { sigla: 'GEI-102', subject: 'ELECTIVA II', areaCode: '79' },
      '04038': { sigla: 'LTC-110', subject: 'TECNOLOGÍA DE CARNES Y DERIVADOS', areaCode: '79' },
      '04040': { sigla: 'RCP-101', subject: 'CULTURA DE PAZ', areaCode: '79' },
      '04041': { sigla: 'DRA-104', subject: 'RESOLUCIÓN ALTERNATIVA DE CONFLICTOS', areaCode: '79' },
      '04042': { sigla: 'WNI-101', subject: 'NEGOCIACIÓN INTERNACIONAL', areaCode: '79' },
      '04043': { sigla: 'URC-101', subject: 'REPUTACIÓN CORPORATIVA', areaCode: '79' },
      '04044': { sigla: 'SIO-103', subject: 'INTERNET DE LAS COSAS', areaCode: '79' },
      '04045': { sigla: 'ZEA-103', subject: 'ENERGÍAS ALTERNATIVAS', areaCode: '79' },
      '04046': { sigla: 'QDI-103', subject: 'DISEÑO 3D PARA INDUSTRIA', areaCode: '79' },

      // 83 - INDUSTRIAL
      '00008': { sigla: 'AAP-190', subject: 'PRODUCCION 190', areaCode: '83' },
      '00013': { sigla: 'AAP-200', subject: 'PRODUCCION 200', areaCode: '83' },
      '00054': { sigla: 'TAD-180', subject: 'GESTION DE CALIDAD', areaCode: '83' },
      '00068': { sigla: 'TIN-120', subject: 'DISEÑO DE PRODUCTOS', areaCode: '83' },
      '00184': { sigla: 'TAD-120', subject: 'SISTEMAS ORGANIZACIONALES', areaCode: '83' },
      '00188': { sigla: 'TEX-220', subject: 'INVESTIGACION OPERATIVA I', areaCode: '83' },
      '00189': { sigla: 'TEX-230', subject: 'INVESTIGACION OPERATIVA II', areaCode: '83' },
      '00227': { sigla: 'TEX-240', subject: 'PROBABILIDAD Y ESTADISTICA', areaCode: '83' },
      '00255': { sigla: 'TAD-210', subject: 'ORGANIZACION INDUSTRIAL', areaCode: '83' },
      '00256': { sigla: 'TAD-240', subject: 'ADMINISTRACIÓN PARA INGENIEROS (EMP II)', areaCode: '83' },
      '00261': { sigla: 'TAD-230', subject: 'PLANEACION Y PROYECTOS', areaCode: '83' },
      '00267': { sigla: 'TIN-160', subject: 'OPERACIONES INDUSTRIALES I', areaCode: '83' },
      '00303': { sigla: 'TIN-130', subject: 'HIGIENE Y SEGURIDAD INDUSTRIAL', areaCode: '83' },
      '00315': { sigla: 'TIN-210', subject: 'TALLER INDUSTRIAL I', areaCode: '83' },
      '00360': { sigla: 'TIN-180', subject: 'PRODUCCION I', areaCode: '83' },
      '00451': { sigla: 'AIO-320', subject: 'INVESTIGACION OPERATIVA', areaCode: '83' },
      '00470': { sigla: 'IND-350', subject: 'CONSTRUCCIONES E INSTALACIONES INDUSTRIALES', areaCode: '83' },
      '00478': { sigla: 'TME-250', subject: 'TECNOLOGIA DE MAQUINAS', areaCode: '83' },
      '00507': { sigla: 'TME-270', subject: 'TERMICOS I', areaCode: '83' },
      '00508': { sigla: 'TME-280', subject: 'TERMICOS II', areaCode: '83' },
      '00509': { sigla: 'TIN-190', subject: 'PRODUCCION II', areaCode: '83' },
      '00510': { sigla: 'TIN-200', subject: 'PRODUCCION III', areaCode: '83' },
      '00511': { sigla: 'TIN-170', subject: 'OPERACIONES INDUSTRIALES II', areaCode: '83' },
      '00512': { sigla: 'TME-170', subject: 'ESTUDIO DE MATERIALES', areaCode: '83' },
      '00513': { sigla: 'TIN-220', subject: 'TALLER INDUSTRIAL II', areaCode: '83' },
      '00514': { sigla: 'TEL-120', subject: 'AUTOMATIZACION Y MANTENIMIENTO INDUST.', areaCode: '83' },
      '00515': { sigla: 'TIN-140', subject: 'INGENIERIA AMBIENTAL', areaCode: '83' },
      '00516': { sigla: 'TIN-230', subject: 'TALLER INDUSTRIAL III', areaCode: '83' },
      '00518': { sigla: 'TTE-150', subject: 'SEMINARIO DE GRADO II (INDUSTRIAL)', areaCode: '83' },
      '00525': { sigla: 'AGO-270', subject: 'GERENCIA OPERATIVA', areaCode: '83' },
      '00589': { sigla: 'PET-100', subject: 'INDUSTRIA PETROLERA', areaCode: '83' },
      '00590': { sigla: 'IND-110', subject: 'DIRECCION DE OPERACIONES', areaCode: '83' },
      '00594': { sigla: 'EMP-140', subject: 'SISTEMAS ORGANIZACIONALES', areaCode: '83' },
      '00597': { sigla: 'COM-130', subject: 'MEDIO AMBIENTE', areaCode: '83' },
      '00810': { sigla: 'AOP-110', subject: 'ADMINISTRACION DE OPERACIONES I', areaCode: '83' },
      '00815': { sigla: 'AOP-120', subject: 'PLANIFICACION Y CONTROL I', areaCode: '83' },
      '00829': { sigla: 'FOG-310', subject: 'ECOLOGIA Y MEDIO AMBIENTE', areaCode: '83' },
      '00834': { sigla: 'AOP-150', subject: 'GESTION DE CALIDAD', areaCode: '83' },
      '00837': { sigla: 'AOP-160', subject: 'ADMINISTRACION DE OPERACIONES II', areaCode: '83' },
      '00840': { sigla: 'MIN-303', subject: 'INVESTIGACION DE OPERACIONES', areaCode: '83' },
      '00859': { sigla: 'AOP-140', subject: 'PLANIFICACION Y CONTROL II', areaCode: '83' },
      '00880': { sigla: 'IND-100', subject: 'GESTION DE LA CALIDAD', areaCode: '83' },
      '00893': { sigla: 'EXT-180', subject: 'PROBABILIDAD Y ESTADISTICA', areaCode: '83' },
      '00903': { sigla: 'COM-150', subject: 'EJERCICIO PROFESIONAL', areaCode: '83' },
      '00917': { sigla: 'EXT-230', subject: 'ESTADISTICA', areaCode: '83' },
      '00918': { sigla: 'IND-140', subject: 'TECNOLOGIA DE LAS MAQUINAS', areaCode: '83' },
      '00921': { sigla: 'IND-160', subject: 'PROCESOS INDUSTRIALES', areaCode: '83' },
      '00922': { sigla: 'IND-170', subject: 'PRODUCCION I', areaCode: '83' },
      '00923': { sigla: 'IND-190', subject: 'INGENIERIA AMBIENTAL', areaCode: '83' },
      '00924': { sigla: 'IND-180', subject: 'MANTENIMIENTO INDUSTRIAL', areaCode: '83' },
      '00926': { sigla: 'IND-200', subject: 'PRODUCCION II', areaCode: '83' },
      '00928': { sigla: 'IND-210', subject: 'INGENIERIA DE SERVICIOS', areaCode: '83' },
      '00929': { sigla: 'EMP-230', subject: 'PLAN DE NEGOCIOS', areaCode: '83' },
      '00971': { sigla: 'EXT-150', subject: 'MATEMATICAS II ADMINISTRATIVA', areaCode: '83' },
      '00984': { sigla: 'EXT-190', subject: 'MATEMATICA APLICADA Y MODELOS', areaCode: '83' },
      '00992': { sigla: 'EMP-120', subject: 'PLANEACION Y PROYECTOS', areaCode: '83' },
      '01001': { sigla: 'IND-150', subject: 'HIGIENE Y SEGURIDAD INDUSTRIAL', areaCode: '83' },
      '01017': { sigla: 'IND-340', subject: 'PROCESOS TERMICOS', areaCode: '83' },
      '01018': { sigla: 'PET-110', subject: 'RESERVORIOS Y PROSPECCION', areaCode: '83' },
      '01019': { sigla: 'PET-120', subject: 'PERFORACION PETROLERA', areaCode: '83' },
      '01020': { sigla: 'PET-130', subject: 'TRANSPORTE Y ALMACENAJE DE HIDROCARBUROS', areaCode: '83' },
      '01021': { sigla: 'PET-140', subject: 'TECNOLOGIA DEL GAS', areaCode: '83' },
      '01022': { sigla: 'PET-150', subject: 'PRODUCCION PETROLERA', areaCode: '83' },
      '01023': { sigla: 'PET-160', subject: 'COMBUSTIBLES Y LUBRICANTES', areaCode: '83' },
      '01024': { sigla: 'PET-170', subject: 'MARKETING HIDROCARBURIFERO', areaCode: '83' },
      '01085': { sigla: 'IND-300', subject: 'TALLER INDUSTRIAL I', areaCode: '83' },
      '01086': { sigla: 'IND-320', subject: 'TALLER INDUSTRIAL II', areaCode: '83' },
      '01087': { sigla: 'IND-330', subject: 'DISEÑO DE PRODUCTOS', areaCode: '83' },
      '01178': { sigla: 'COM-170', subject: 'ELECTIVA I (PETROLERA)', areaCode: '83' },
      '01184': { sigla: 'COM-160', subject: 'TOPICOS (INDUSTRIAL)', areaCode: '83' },
      '01186': { sigla: 'COM-160', subject: 'TOPICOS (PETROLERA)', areaCode: '83' },
      '03032': { sigla: 'PMA-301', subject: 'MEDIO AMBIENTE', areaCode: '83' },
      '03046': { sigla: 'PAP-301', subject: 'PLANIFICACION Y CONTROL DE OPERACIONES I', areaCode: '83' },
      '03047': { sigla: 'PAP-301', subject: 'PLANIFICACIÓN Y CONTROL DE OPERACIONES I', areaCode: '83' },
      '03056': { sigla: 'PAP-302', subject: 'PLANIFICACION Y CONTROL DE OPERACIONES II', areaCode: '83' },
      '03057': { sigla: 'PAP-302', subject: 'PLANIFICACION Y CONTROL DE OPERACIONES II', areaCode: '83' },
      '03058': { sigla: 'PAT-301', subject: 'GESTION DE LA CALIDAD', areaCode: '83' },
      '03059': { sigla: 'PAT-301', subject: 'GESTION DE LA CALIDAD', areaCode: '83' },
      '03071': { sigla: 'BMA-305', subject: 'INVESTIGACIÓN OPERATIVA', areaCode: '83' },
      '03072': { sigla: 'BMA-305', subject: 'INVESTIGACIÓN OPERATIVA', areaCode: '83' },
      '03220': { sigla: 'PMA-302', subject: 'INGENIERIA AMBIENTAL', areaCode: '83' },
      '03221': { sigla: 'PPR-310', subject: 'ORGANIZACION Y METODOS', areaCode: '83' },
      '03222': { sigla: 'BMA-304', subject: 'INVESTIGACION OPERATIVA', areaCode: '83' },
      '03223': { sigla: 'PPI-302', subject: 'OPERACIONES UNITARIAS', areaCode: '83' },
      '03226': { sigla: 'PAT-305', subject: 'HIGIENE Y SEGURIDAD INDUSTRIAL', areaCode: '83' },
      '03227': { sigla: 'PPI-303', subject: 'PROCESOS INDUSTRIALES I', areaCode: '83' },
      '03228': { sigla: 'PAT-306', subject: 'MANTENIMIENTO INDUSTRIAL', areaCode: '83' },
      '03230': { sigla: 'PPR-301', subject: 'PRODUCCION I', areaCode: '83' },
      '03233': { sigla: 'PEI-301', subject: 'ELECTIVA I (INDUSTRIAL)', areaCode: '83' },
      '03234': { sigla: 'PPI-304', subject: 'PROCESOS INDUSTRIALES II', areaCode: '83' },
      '03236': { sigla: 'PPR-302', subject: 'PRODUCCION II', areaCode: '83' },
      '03237': { sigla: 'PPY-302', subject: 'PREPARACION Y EVALUACION DE PROYECTOS', areaCode: '83' },
      '03238': { sigla: 'PEI-302', subject: 'ELECTIVA II (INDUSTRIAL)', areaCode: '83' },
      '03240': { sigla: 'PPY-303', subject: 'GESTION DE PROYECTOS', areaCode: '83' },
      '03241': { sigla: 'PEI-303', subject: 'ELECTIVA III (INDUSTRIAL)', areaCode: '83' },
      '03243': { sigla: 'BMA-303', subject: 'PROBABILIDAD Y ESTADISTICA', areaCode: '83' },
      '03266': { sigla: 'PET-300', subject: 'INDUSTRIA PETROLERA', areaCode: '83' },
      '03267': { sigla: 'PET-301', subject: 'GEOLOGIA DEL SUBSUELO', areaCode: '83' },
      '03268': { sigla: 'PET-321', subject: 'PERFORACION PETROLERA', areaCode: '83' },
      '03269': { sigla: 'PET-332', subject: 'GAS NATURAL', areaCode: '83' },
      '03270': { sigla: 'PET-302', subject: 'RESERVORIOS', areaCode: '83' },
      '03271': { sigla: 'PET-320', subject: 'FLUIDOS DE PERFORACIÓN', areaCode: '83' },
      '03272': { sigla: 'PET-340', subject: 'COMBUSTIBLES Y LUBRICANTES', areaCode: '83' },
      '03273': { sigla: 'PET-330', subject: 'PRODUCCIÓN PETROLERA', areaCode: '83' },
      '03274': { sigla: 'PET-322', subject: 'CEMENTACION PETROLERA', areaCode: '83' },
      '03275': { sigla: 'PET-341', subject: 'TRANSPORTE Y ALMACENAJE DE HIDROCARBUROS', areaCode: '83' },
      '03276': { sigla: 'PET-316', subject: 'ELECTIVA I (PETROLERA)', areaCode: '83' },
      '03277': { sigla: 'PET-334', subject: 'TECNOLOGÍA DEL GAS', areaCode: '83' },
      '03278': { sigla: 'PET-317', subject: 'ELECTIVA II (PETROLERA)', areaCode: '83' },
      '03279': { sigla: 'PET-342', subject: 'INDUSTRIA PETROQUIMICA', areaCode: '83' },
      '03280': { sigla: 'PET-343', subject: 'DISEÑO DE PLANTAS', areaCode: '83' },
      '03281': { sigla: 'PET-303', subject: 'SIMULACION DE RESERVORIO', areaCode: '83' },
      '03282': { sigla: 'PET-345', subject: 'COMERCIALIZACIÓN DE HIDROCARBUROS', areaCode: '83' },
      '03284': { sigla: 'PET-318', subject: 'ELECTIVA III (PETROLERA)', areaCode: '83' },
      '03285': { sigla: 'PET-336', subject: 'INSTALACIÓN DE GAS', areaCode: '83' },
      '03470': { sigla: 'BMA-304', subject: 'INVESTIGACIÓN OPERATIVA', areaCode: '83' },
      '03553': { sigla: 'TPMA-30', subject: 'MEDIO AMBIENTE TEC', areaCode: '83' },
      '03744': { sigla: 'DLP-201', subject: 'LIDERAZGO Y PLANIFICACIÓN', areaCode: '83' },
      '03745': { sigla: 'DIS-202', subject: 'REQUISITOS ISO 9001:2015', areaCode: '83' },
      '03746': { sigla: 'DPS-203', subject: 'DESARROLLO DE PRODUCTOS Y SERVICIOS', areaCode: '83' },
      '03747': { sigla: 'PFA-204', subject: 'PROGRAMAS DE PRERREQUISITOS PARA FABRICACION DE ALIMENTOS', areaCode: '83' },
      '03748': { sigla: 'HAC-205', subject: 'HACCP', areaCode: '83' },
      '03749': { sigla: 'SIS-206', subject: 'SISTEMAS DE GESTIÓN DE INOCUIDAD ALIMENTARIA ISO 22000', areaCode: '83' },
      '03750': { sigla: 'ALL-207', subject: 'AUDITORIAS INTERNAS ISO 19011-2018', areaCode: '83' },
      '03751': { sigla: 'FSS-208', subject: 'FSSC 22000 VERSION 5.1', areaCode: '83' },
      '03752': { sigla: 'BRC-209', subject: 'BRC-8 FSMA', areaCode: '83' },
      '03753': { sigla: 'DAF-210', subject: 'DEFENSA DE ALIMENTOS-FRAUDE ALIMENTARIO', areaCode: '83' },
      '03967': { sigla: 'PMA-301', subject: 'MEDIO AMBIENTE', areaCode: '83' },
      '04009': { sigla: 'IHS-102', subject: 'HIGIENE Y SEGURIDAD INDUSTRIAL', areaCode: '83' },
      '04016': { sigla: 'IGC-101', subject: 'GESTIÓN DE CALIDAD', areaCode: '83' },
      '04024': { sigla: 'IIA-103', subject: 'INGENIERÍA AMBIENTAL', areaCode: '83' },
      '04035': { sigla: 'IPE-105', subject: 'PREPARACIÓN Y EVALUACIÓN DE PROYECTOS', areaCode: '83' },
      '04036': { sigla: 'GSV-109', subject: 'SEMINARIO DE VINCULACIÓN PROFESIONAL Y GRADO', areaCode: '83' },
      '04039': { sigla: 'LDP-114', subject: 'DISEÑO DE PLANTAS', areaCode: '83' },
      '20258': { sigla: 'FSE-470', subject: 'SEMINARIO ESPECIAL 4', areaCode: '83' },
      '20259': { sigla: 'FSE-370', subject: 'SEMINARIO ESPECIAL 2', areaCode: '83' },
      '20474': { sigla: 'PRO-730', subject: 'SEMINARIO DE GRADO', areaCode: '83' },
      '20493': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '83' },
      '20495': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '83' },
      '20502': { sigla: 'COM-180', subject: 'ELECTIVA II(EMP I)', areaCode: '83' },
      '20507': { sigla: 'COM-190', subject: 'ELECTIVA III(EMP II)', areaCode: '83' },
      '20624': { sigla: 'TAD-120', subject: 'ADMINISTRACION PARA INGENIEROS', areaCode: '83' },

      // 84 - ADMINISTRACION
      '00003': { sigla: 'AAD-140', subject: 'ADMINISTRACION 140', areaCode: '84' },
      '00005': { sigla: 'ADM-120', subject: 'ORGANIZACION', areaCode: '84' },
      '00015': { sigla: 'AAU-260', subject: 'ADMINISTRACION 260', areaCode: '84' },
      '00018': { sigla: 'AAD-170', subject: 'ADMINISTRACION 170', areaCode: '84' },
      '00019': { sigla: 'AAP-180', subject: 'ADMINISTRACION 180', areaCode: '84' },
      '00029': { sigla: 'TAD-110', subject: 'ADMINISTRACION DE RECURSOS HUMANOS', areaCode: '84' },
      '00179': { sigla: 'ASI-340', subject: 'ADMINISTRACION 340', areaCode: '84' },
      '00253': { sigla: 'AOG-150', subject: 'ADMINISTRACION 150', areaCode: '84' },
      '00257': { sigla: 'TAD-220', subject: 'ORGANIZACION Y METODOS', areaCode: '84' },
      '00379': { sigla: 'ASA-230', subject: 'ADMINISTRACION 230', areaCode: '84' },
      '00380': { sigla: 'ASO-160', subject: 'SOCIOLOGIA 160', areaCode: '84' },
      '00387': { sigla: 'ADG-250', subject: 'DIRECCION GENERAL', areaCode: '84' },
      '00411': { sigla: 'ADM-102', subject: 'ADMINISTRACION', areaCode: '84' },
      '00437': { sigla: 'APY-350', subject: 'SEMINARIO DE GRADO I (ADMINISTRACION)', areaCode: '84' },
      '00453': { sigla: 'AAP-320', subject: 'PROYECTOS 320', areaCode: '84' },
      '00457': { sigla: 'ASG-450', subject: 'SEMINARIO DE GRADO II (AUD., MARK, ADM.)', areaCode: '84' },
      '00526': { sigla: 'API-420', subject: 'ADMINISTRACION 420', areaCode: '84' },
      '00528': { sigla: 'AFI-420', subject: 'FINANZAS 420', areaCode: '84' },
      '00561': { sigla: 'APP-400', subject: 'POLITICA EMPRESARIAL', areaCode: '84' },
      '00577': { sigla: 'ADM-110', subject: 'ADMINISTRACION GENERAL', areaCode: '84' },
      '00591': { sigla: 'EMP-100', subject: 'ADMINISTRACION', areaCode: '84' },
      '00805': { sigla: 'FOG-130', subject: 'ACTUACION PROFESIONAL', areaCode: '84' },
      '00816': { sigla: 'ADM-120', subject: 'ORGANIZACION', areaCode: '84' },
      '00822': { sigla: 'REH-300', subject: 'ADMINISTRACION DE RECURSOS HUMANOS', areaCode: '84' },
      '00842': { sigla: 'ADM-250', subject: 'ADMINISTRACION ESTRATEGICA I', areaCode: '84' },
      '00845': { sigla: 'PRO-720', subject: 'PROYECTO EMPRESARIAL', areaCode: '84' },
      '00858': { sigla: 'ADM-220', subject: 'TOMA DE DECISIONES', areaCode: '84' },
      '00860': { sigla: 'REH-310', subject: 'ESTUDIO DEL TRABAJO', areaCode: '84' },
      '00861': { sigla: 'ADM-260', subject: 'DISEÑO DE ESTRUCTURAS ORGANIZATIVAS', areaCode: '84' },
      '00862': { sigla: 'REH-320', subject: 'PLANEACION ESTRATEGICA DE RECURSOS HUMANOS', areaCode: '84' },
      '00863': { sigla: 'REH-330', subject: 'DISEÑO DEL PUESTO DE TRABAJO', areaCode: '84' },
      '00864': { sigla: 'REH-340', subject: 'RECLUTAMIENTO Y SELECCION DE PERSONAL', areaCode: '84' },
      '00865': { sigla: 'REH-350', subject: 'DESARROLLO Y FORMACION DE PERSONAL', areaCode: '84' },
      '00866': { sigla: 'REH-360', subject: 'EVALUACION DEL DESEMPEÑO Y ESTIMULACION', areaCode: '84' },
      '00867': { sigla: 'REH-370', subject: 'POLITICA Y ESTRUCTURA SALARIAL', areaCode: '84' },
      '00868': { sigla: 'REH-380', subject: 'RELACIONES LABORALES', areaCode: '84' },
      '00870': { sigla: 'PRO-720', subject: 'PROYECTO DE ADMINISTRACION DE RECURSOS HUMANOS', areaCode: '84' },
      '00875': { sigla: 'ADM-280', subject: 'SISTEMAS DE INFORMACION', areaCode: '84' },
      '00876': { sigla: 'ADM-290', subject: 'ADMINISTRACION ESTRATEGICA II', areaCode: '84' },
      '00877': { sigla: 'ADM-300', subject: 'ADMINISTRACION PUBLICA', areaCode: '84' },
      '00878': { sigla: 'EMP-170', subject: 'ORGANIZACION Y METODOS', areaCode: '84' },
      '00879': { sigla: 'EMP-180', subject: 'RECURSOS HUMANOS', areaCode: '84' },
      '00915': { sigla: 'IND-130', subject: 'CONTROL DE GESTION', areaCode: '84' },
      '00925': { sigla: 'EMP-220', subject: 'DIRECCION ESTRATEGICA', areaCode: '84' },
      '00931': { sigla: 'EMP-250', subject: 'HABILIDADES DIRECTIVAS', areaCode: '84' },
      '00995': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '84' },
      '01083': { sigla: 'ADM-210', subject: 'COMPORTAMIENTO ORGANIZACIONAL', areaCode: '84' },
      '01084': { sigla: 'REH-390', subject: 'AUDITORIA Y CONTROL DE RECURSOS HUMANOS', areaCode: '84' },
      '01179': { sigla: 'COM-170', subject: 'ELECTIVA I (EMPRESARIAL)', areaCode: '84' },
      '01195': { sigla: 'REH-300', subject: 'RECURSOS HUMANOS', areaCode: '84' },
      '03000': { sigla: 'AAF-300', subject: 'FUNDAMENTOS DE ADMINISTRACIÓN', areaCode: '84' },
      '03001': { sigla: 'AAF-300', subject: 'FUNDAMENTOS DE ADMINISTRACIÓN', areaCode: '84' },
      '03012': { sigla: 'AAO-301', subject: 'ORGANIZACIÓN', areaCode: '84' },
      '03013': { sigla: 'AAO-301', subject: 'ORGANIZACIÓN', areaCode: '84' },
      '03022': { sigla: 'AFC-301', subject: 'COMPORTAMIENTO ORGANIZACIONAL', areaCode: '84' },
      '03023': { sigla: 'AFC-301', subject: 'COMPORTAMIENTO ORGANIZACIONAL', areaCode: '84' },
      '03042': { sigla: 'AFG-300', subject: 'GESTION DEL TALENTO HUMANO', areaCode: '84' },
      '03043': { sigla: 'AFG-300', subject: 'GESTIÓN DEL TALENTO HUMANO', areaCode: '84' },
      '03054': { sigla: 'AAD-302', subject: 'DISEÑO DE ESTRUCTURAS ORGANIZATIVAS', areaCode: '84' },
      '03055': { sigla: 'AAD-302', subject: 'DISEÑO DE ESTRUCTURAS ORGANIZATIVAS', areaCode: '84' },
      '03060': { sigla: 'AFT-302', subject: 'TOMA DE DECISIONES', areaCode: '84' },
      '03061': { sigla: 'AFT-302', subject: 'TOMA DE DECISIONES', areaCode: '84' },
      '03064': { sigla: 'ADD-300', subject: 'DIRECCIÓN ESTRATÉGICA I', areaCode: '84' },
      '03065': { sigla: 'ADD-300', subject: 'DIRECCIÓN ESTRATÉGICA I', areaCode: '84' },
      '03073': { sigla: 'AAA-303', subject: 'ADMINISTRACIÓN PÚBLICA', areaCode: '84' },
      '03074': { sigla: 'AAA-303', subject: 'ADMINISTRACIÓN PÚBLICA', areaCode: '84' },
      '03075': { sigla: 'AEA-360', subject: 'ELECTIVA I (ADMINISTRACION)', areaCode: '84' },
      '03076': { sigla: 'ADS-300', subject: 'SISTEMAS DE INFORMACION ADMINISTRATIVO', areaCode: '84' },
      '03077': { sigla: 'ADS-300', subject: 'SISTEMAS DE INFORMACION ADMINISTRATIVO', areaCode: '84' },
      '03078': { sigla: 'ADD-304', subject: 'DIRECCION ESTRATEGICA II', areaCode: '84' },
      '03079': { sigla: 'ADD-304', subject: 'DIRECCION ESTRATEGICA II', areaCode: '84' },
      '03086': { sigla: 'AEA-372', subject: 'ELECTIVA II (ADMINISTRACION)', areaCode: '84' },
      '03087': { sigla: 'ADI-301', subject: 'INNOVACIÓN GERENCIAL', areaCode: '84' },
      '03088': { sigla: 'ADI-301', subject: 'INNOVACIÓN GERENCIAL', areaCode: '84' },
      '03089': { sigla: 'ADH-303', subject: 'HABILIDADES DIRECTIVAS', areaCode: '84' },
      '03090': { sigla: 'ADH-303', subject: 'HABILIDADES DIRECTIVAS', areaCode: '84' },
      '03091': { sigla: 'AEA-383', subject: 'ELECTIVA III (ADMINISTRACION)', areaCode: '84' },
      '03229': { sigla: 'ADD-300', subject: 'DIRECCION ESTRATEGICA I', areaCode: '84' },
      '03231': { sigla: 'PPY-301', subject: 'DESARROLLO EMPRESARIAL', areaCode: '84' },
      '03996': { sigla: 'EFA-103', subject: 'FUNDAMENTOS DE ADMINISTRACIÓN', areaCode: '84' },
      '04030': { sigla: 'GHD-110', subject: 'HABILIDADES DIRECTIVAS Y LIDERAZGOS', areaCode: '84' },
      '04048': { sigla: 'EFA-103', subject: 'FUNDAMENTOS DE ADMINISTRACIÓN', areaCode: '84' },
      '20190': { sigla: 'GEO-110', subject: 'GEOGRAFIA ECONOMICA DE BOLIVIA', areaCode: '84' },
      '20197': { sigla: 'FOG-003', subject: 'ADMINISTRACION GENERAL', areaCode: '84' },
      '20254': { sigla: 'CMI-140', subject: 'METODOLOGIA DE LA INVESTIGACION PARA LAS CIENCIAS ADMINISTRATIVAS', areaCode: '84' },
      '20255': { sigla: 'MSE-370', subject: 'SEMINARIO ESPECIAL 2', areaCode: '84' },
      '20256': { sigla: 'MSE-470', subject: 'SEMINARIO ESPECIAL 3', areaCode: '84' },
      '20503': { sigla: 'COM-180', subject: 'ELECTIVA II(EMP I)', areaCode: '84' },
      '20622': { sigla: 'PRO-730', subject: 'SEMINARIO DE GRADO', areaCode: '84' },

      // 85 - AUDITORIA
      '00006': { sigla: 'ACC-200', subject: 'CONTABILIDAD 200 PARA AUDITORES', areaCode: '85' },
      '00069': { sigla: 'ACB-170', subject: 'CONTABILIDAD 170', areaCode: '85' },
      '00071': { sigla: 'ACS-180', subject: 'CONTABILIDAD 180', areaCode: '85' },
      '00072': { sigla: 'ACC-190', subject: 'CONTABILIDAD 190', areaCode: '85' },
      '00073': { sigla: 'TAD-140', subject: 'CONTABILIDAD Y COSTOS INDUSTRIALES', areaCode: '85' },
      '00074': { sigla: 'ACC-200', subject: 'CONTABILIDAD 200', areaCode: '85' },
      '00075': { sigla: 'CON-101', subject: 'CONTABILIDAD', areaCode: '85' },
      '00078': { sigla: 'ADP-190', subject: 'ADMINISTRACION 190', areaCode: '85' },
      '00080': { sigla: 'ACO-210', subject: 'CONTABILIDAD 210', areaCode: '85' },
      '00342': { sigla: 'APX-350', subject: 'SEMINARIO DE GRADO I (CONTADURIA)', areaCode: '85' },
      '00440': { sigla: 'ACM-220', subject: 'CONTABILIDAD 220', areaCode: '85' },
      '00443': { sigla: 'ACG-280', subject: 'CONTABILIDAD 280', areaCode: '85' },
      '00444': { sigla: 'AGU-230', subject: 'CONTABILIDAD 230', areaCode: '85' },
      '00445': { sigla: 'AUD-310', subject: 'AUDITORIA 310', areaCode: '85' },
      '00446': { sigla: 'AUD-320', subject: 'AUDITORIA 320', areaCode: '85' },
      '00447': { sigla: 'AGA-370', subject: 'AUDITORIA 370', areaCode: '85' },
      '00455': { sigla: 'AAI-380', subject: 'AUDITORIA 380', areaCode: '85' },
      '00456': { sigla: 'AAG-390', subject: 'AUDITORIA 390', areaCode: '85' },
      '00527': { sigla: 'AAO-360', subject: 'AUDITORIA 360', areaCode: '85' },
      '00801': { sigla: 'CON-210', subject: 'CONTABILIDAD BASICA I', areaCode: '85' },
      '00808': { sigla: 'CON-220', subject: 'CONTABILIDAD BASICA II', areaCode: '85' },
      '00811': { sigla: 'CST-410', subject: 'COSTOS BASICOS', areaCode: '85' },
      '00846': { sigla: 'PRO-730', subject: 'SEMINARIO DE GRADO', areaCode: '85' },
      '00857': { sigla: 'CST-420', subject: 'SISTEMA DE COSTOS', areaCode: '85' },
      '00884': { sigla: 'CON-280', subject: 'CONTABILIDAD DE ENTIDADES FINANCIERAS', areaCode: '85' },
      '00886': { sigla: 'AUD-610', subject: 'AUDITORIA FINANCIERA I', areaCode: '85' },
      '00887': { sigla: 'AUD-620', subject: 'AUDITORIA FINANCIERA II', areaCode: '85' },
      '00889': { sigla: 'AUD-630', subject: 'AUDITORIA DE GESTION', areaCode: '85' },
      '00890': { sigla: 'AUD-640', subject: 'AUDITORIA FISCAL', areaCode: '85' },
      '00894': { sigla: 'CON-300', subject: 'CONTABILIDAD EXTRACTIVA', areaCode: '85' },
      '00932': { sigla: 'AUD-660', subject: 'AUDITORIA GUBERNAMENTAL', areaCode: '85' },
      '00943': { sigla: 'CON-270', subject: 'CONTABILIDAD GUBERNAMENTAL', areaCode: '85' },
      '00969': { sigla: 'EMP-160', subject: 'CONTABILIDAD', areaCode: '85' },
      '00974': { sigla: 'CON-230', subject: 'TALLER DE CONTABILIDAD', areaCode: '85' },
      '00975': { sigla: 'CON-240', subject: 'CONTABILIDAD INTERMEDIA', areaCode: '85' },
      '00977': { sigla: 'CON-250', subject: 'CONTABILIDAD AVANZADA', areaCode: '85' },
      '00982': { sigla: 'AUD-650', subject: 'PRACTICA DE AUDITORIA', areaCode: '85' },
      '00983': { sigla: 'CON-290', subject: 'CONTABILIDAD AGROPECUARIA', areaCode: '85' },
      '03009': { sigla: 'FCO-300', subject: 'CONTABILIDAD BÁSICA', areaCode: '85' },
      '03010': { sigla: 'FCO-300', subject: 'CONTABILIDAD BÁSICA', areaCode: '85' },
      '03018': { sigla: 'FCT-300', subject: 'COSTOS I', areaCode: '85' },
      '03025': { sigla: 'FCT-300', subject: 'COSTOS I', areaCode: '85' },
      '03030': { sigla: 'FCO-301', subject: 'CONTABILIDAD INTERMEDIA', areaCode: '85' },
      '03031': { sigla: 'FCO-301', subject: 'CONTABILIDAD INTERMEDIA', areaCode: '85' },
      '03096': { sigla: 'FCO-304', subject: 'CONTABILIDAD AVANZADA', areaCode: '85' },
      '03097': { sigla: 'FCO-304', subject: 'CONTABILIDAD AVANZADA', areaCode: '85' },
      '03098': { sigla: 'FCO-302', subject: 'CONTABILIDAD TRIBUTARIA', areaCode: '85' },
      '03099': { sigla: 'FCO-302', subject: 'CONTABILIDAD TRIBUTARIA', areaCode: '85' },
      '03100': { sigla: 'FCT-301', subject: 'COSTOS II', areaCode: '85' },
      '03101': { sigla: 'FCT-301', subject: 'COSTOS II', areaCode: '85' },
      '03102': { sigla: 'FCO-306', subject: 'TALLER DE CONTABILIDAD', areaCode: '85' },
      '03103': { sigla: 'FCO-306', subject: 'TALLER DE CONTABILIDAD', areaCode: '85' },
      '03104': { sigla: 'FCT-302', subject: 'TALLER DE COSTOS', areaCode: '85' },
      '03105': { sigla: 'FCO-307', subject: 'CONTABILIDAD BANCARIA', areaCode: '85' },
      '03106': { sigla: 'FCO-307', subject: 'CONTABILIDAD BANCARIA', areaCode: '85' },
      '03109': { sigla: 'FAU-300', subject: 'AUDITORIA FINANCIERA', areaCode: '85' },
      '03110': { sigla: 'FAU-300', subject: 'AUDITORIA FINANCIERA', areaCode: '85' },
      '03122': { sigla: 'FCO-309', subject: 'CONTABILIDAD EXTRACTIVA', areaCode: '85' },
      '03123': { sigla: 'FCO-308', subject: 'CONTABILIDAD AGROPECUARIA', areaCode: '85' },
      '03124': { sigla: 'FCO-308', subject: 'CONTABILIDAD AGROPECUARIA', areaCode: '85' },
      '03125': { sigla: 'FCO-310', subject: 'CONTABILIDAD GUBERNAMENTAL', areaCode: '85' },
      '03126': { sigla: 'FCO-310', subject: 'CONTABILIDAD GUBERNAMENTAL', areaCode: '85' },
      '03127': { sigla: 'FCP-301', subject: 'ELECTIVA I (CONTADURIA PUBLICA)', areaCode: '85' },
      '03130': { sigla: 'FAU-301', subject: 'AUDITORIA DE GESTION', areaCode: '85' },
      '03131': { sigla: 'FAU-301', subject: 'AUDITORIA DE GESTION', areaCode: '85' },
      '03132': { sigla: 'FAU-302', subject: 'AUDITORIA TRIBUTARIA', areaCode: '85' },
      '03133': { sigla: 'FAU-302', subject: 'AUDITORIA TRIBUTARIA', areaCode: '85' },
      '03134': { sigla: 'FAU-303', subject: 'AUDITORIA GUBERNAMENTAL', areaCode: '85' },
      '03135': { sigla: 'FAU-303', subject: 'AUDITORIA GUBERNAMENTAL', areaCode: '85' },
      '03136': { sigla: 'FCP-302', subject: 'ELECTIVA II (CONTADURIA PUBLICA)', areaCode: '85' },
      '03137': { sigla: 'FAU-306', subject: 'AUDITORIA FORENSE', areaCode: '85' },
      '03138': { sigla: 'FAU-306', subject: 'AUDITORIA FORENSE', areaCode: '85' },
      '03139': { sigla: 'FAU-308', subject: 'TALLER DE AUDITORIA', areaCode: '85' },
      '03140': { sigla: 'FAU-308', subject: 'TALLER DE AUDITORIA', areaCode: '85' },
      '03141': { sigla: 'FCP-303', subject: 'ELECTIVA III (CONTADURIA PUBLICA)', areaCode: '85' },
      '03156': { sigla: 'FIN-308', subject: 'FINANZAS INTERNACIONALES', areaCode: '85' },
      '03219': { sigla: 'FCO-306', subject: 'CONTABILIDAD FINANCIERA', areaCode: '85' },
      '03225': { sigla: 'FCT-303', subject: 'CONTABILIDAD DE COSTOS', areaCode: '85' },
      '03537': { sigla: 'FCO-307', subject: 'CONTABILIDAD BANCARIA', areaCode: '85' },
      '03539': { sigla: 'FCT-302', subject: 'TALLER DE COSTOS', areaCode: '85' },
      '20263': { sigla: 'DSE-370', subject: 'SEMINARIO ESPECIAL 3', areaCode: '85' },
      '20621': { sigla: 'PRO-730', subject: 'SEMINARIO DE GRADO', areaCode: '85' },

      // 88 - SISTEMAS
      '00045': { sigla: 'TSI-140', subject: 'BASE DE DATOS II', areaCode: '88' },
      '00084': { sigla: 'COP-502', subject: 'COMPUTACION', areaCode: '88' },
      '00133': { sigla: 'TEL-220', subject: 'MANTENIMIENTO DE COMPUTADORAS II', areaCode: '88' },
      '00134': { sigla: 'TSI-150', subject: 'ESTRUCTURA DE DATOS', areaCode: '88' },
      '00174': { sigla: 'TSI-160', subject: 'INTRODUCCION A LA INFORMATICA', areaCode: '88' },
      '00186': { sigla: 'TSI-120', subject: 'ANALISIS Y DISEÑO DE SISTEMAS II', areaCode: '88' },
      '00264': { sigla: 'TSI-180', subject: 'PROGRAMACION II', areaCode: '88' },
      '00265': { sigla: 'TSI-190', subject: 'PROGRAMACION III', areaCode: '88' },
      '00294': { sigla: 'TSI-210', subject: 'SEMINARIO DE INFORMATICA', areaCode: '88' },
      '00310': { sigla: 'TSI-230', subject: 'SISTEMAS OPERATIVOS', areaCode: '88' },
      '00324': { sigla: 'TSI-250', subject: 'TALLER DE PROGRAMACION', areaCode: '88' },
      '00326': { sigla: 'TSI-260', subject: 'TALLER DE SISTEMAS', areaCode: '88' },
      '00354': { sigla: 'TEL-210', subject: 'MANTENIMIENTO DE COMPUTADORAS I', areaCode: '88' },
      '00367': { sigla: 'TSI-170', subject: 'PROGRAMACION I', areaCode: '88' },
      '00368': { sigla: 'TSI-110', subject: 'ANALISIS Y DISEÑO DE SISTEMAS I', areaCode: '88' },
      '00506': { sigla: 'TSI-220', subject: 'SISTEMAS INFORMATICOS', areaCode: '88' },
      '00582': { sigla: 'SIS-100', subject: 'DESARROLLO DE APLICACIONES PARA INTERNET I', areaCode: '88' },
      '00584': { sigla: 'SIS-110', subject: 'INTRODUCCION A LA PROGRAMACION', areaCode: '88' },
      '00592': { sigla: 'SIS-270', subject: 'APLICACIONES INFORMATICAS', areaCode: '88' },
      '00818': { sigla: 'MIN-410', subject: 'INTRODUCCION A LA INFORMATICA', areaCode: '88' },
      '00823': { sigla: 'SIS-120', subject: 'PROGRAMACION I', areaCode: '88' },
      '00825': { sigla: 'MIN-420', subject: 'INFORMATICA APLICADA', areaCode: '88' },
      '00881': { sigla: 'SIS-150', subject: 'BASE DE DATOS I', areaCode: '88' },
      '00883': { sigla: 'SIS-180', subject: 'INTELIGENCIA ARTIFICIAL Y SISTEMAS EXPERTOS', areaCode: '88' },
      '00899': { sigla: 'SIS-210', subject: 'COMERCIO ELECTRONICO', areaCode: '88' },
      '00900': { sigla: 'SIS-220', subject: 'BASE DE DATOS II', areaCode: '88' },
      '00901': { sigla: 'SIS-230', subject: 'ANALISIS DE SISTEMAS II', areaCode: '88' },
      '00907': { sigla: 'SIS-240', subject: 'SEMINARIO DE INFORMATICA', areaCode: '88' },
      '00908': { sigla: 'SIS-250', subject: 'INGENIERIA DE SOFTWARE', areaCode: '88' },
      '00927': { sigla: 'SIS-280', subject: 'SISTEMAS DE INFORMACION', areaCode: '88' },
      '00972': { sigla: 'SIS-130', subject: 'PROGRAMACION II', areaCode: '88' },
      '00973': { sigla: 'SIS-170', subject: 'SISTEMAS OPERATIVOS', areaCode: '88' },
      '00980': { sigla: 'SIS-190', subject: 'TALLER DE SISTEMAS', areaCode: '88' },
      '00994': { sigla: 'SIS-260', subject: 'AUDITORIA EN SISTEMAS INFORMATICOS', areaCode: '88' },
      '01007': { sigla: 'SIS-140', subject: 'PROGRAMACION III', areaCode: '88' },
      '01025': { sigla: 'SIS-160', subject: 'ANALISIS DE SISTEMAS I', areaCode: '88' },
      '01037': { sigla: 'SIS-200', subject: 'DESARROLLO DE APLICACIONES PARA INTERNET II', areaCode: '88' },
      '01089': { sigla: 'SIP-100', subject: 'INTRODUCCION A LA INFORMATICA', areaCode: '88' },
      '01091': { sigla: 'SIP-210', subject: 'ADMINISTRACION DE SISTEMAS OPERATIVOS II', areaCode: '88' },
      '01092': { sigla: 'SIP-220', subject: 'ADMINISTRACION DE SISTEMAS OPERATIVOS III', areaCode: '88' },
      '01093': { sigla: 'SIP-200', subject: 'ADMINISTRACION DE SISTEMAS OPERATIVOS I', areaCode: '88' },
      '01094': { sigla: 'SIP-230', subject: 'ADMINISTRACION DE SISTEMAS OPERATIVOS IV', areaCode: '88' },
      '01095': { sigla: 'SIP-300', subject: 'DESARROLLO DE APLICACIONES I', areaCode: '88' },
      '01096': { sigla: 'SIP-310', subject: 'ADMINISTRACION DE BASES DE DATOS', areaCode: '88' },
      '01098': { sigla: 'SIP-320', subject: 'PROGRAMACION DE BASES DE DATOS', areaCode: '88' },
      '01099': { sigla: 'SIP-330', subject: 'DESARROLLO DE APLICACIONES II', areaCode: '88' },
      '01100': { sigla: 'SIP-340', subject: 'DESARROLLO DE APLICACIONES III', areaCode: '88' },
      '01101': { sigla: 'SIP-350', subject: 'PROYECTO INTEGRAL DE SISTEMAS', areaCode: '88' },
      '01102': { sigla: 'SIP-400', subject: 'DESARROLLO DE APLICACIONES IV', areaCode: '88' },
      '01103': { sigla: 'SIP-410', subject: 'DESARROLLO DE APLICACIONES V', areaCode: '88' },
      '01104': { sigla: 'SIP-420', subject: 'ADMINISTRACION DE SISTEMAS OPERATIVOS V', areaCode: '88' },
      '01105': { sigla: 'SIP-430', subject: 'ADMINISTRACION DE SISTEMAS OPERATIVOS VI', areaCode: '88' },
      '01106': { sigla: 'SIP-440', subject: 'DESARROLLO DE APLICACIONES VI', areaCode: '88' },
      '01109': { sigla: 'INF-100', subject: 'INTRODUCCION A LA INFORMATICA', areaCode: '88' },
      '01163': { sigla: 'MIN-430', subject: 'SISTEMAS INFORMATICOS DE GESTION', areaCode: '88' },
      '01176': { sigla: 'INT-002', subject: 'INTERDISCIPLINA II', areaCode: '88' },
      '01187': { sigla: 'COM-160', subject: 'TOPICOS (INFORMATICA)', areaCode: '88' },
      '03019': { sigla: 'SOB-304', subject: 'INTRODUCCIÓN A LA INFORMÁTICA', areaCode: '88' },
      '03024': { sigla: 'SOB-304', subject: 'INTRODUCCIÓN A LA INFORMÁTICA', areaCode: '88' },
      '03035': { sigla: 'SOB-305', subject: 'INFORMÁTICA APLICADA', areaCode: '88' },
      '03036': { sigla: 'SOB-305', subject: 'INFORMÁTICA APLICADA', areaCode: '88' },
      '03120': { sigla: 'SCC-301', subject: 'CIENCIAS DE LA COMPUTACION', areaCode: '88' },
      '03121': { sigla: 'SCC-301', subject: 'CIENCIAS DE LA COMPUTACION', areaCode: '88' },
      '03128': { sigla: 'FAU-305', subject: 'AUDITORIA DE SISTEMAS', areaCode: '88' },
      '03129': { sigla: 'FAU-305', subject: 'AUDITORIA DE SISTEMAS', areaCode: '88' },
      '03204': { sigla: 'SCC-301', subject: 'FUNDAMENTOS DE LAS CIENCIAS DE LA COMPUTACION', areaCode: '88' },
      '03242': { sigla: 'PTG-301', subject: 'TALLER DE GRADUACION (INDUSTRIAL)', areaCode: '88' },
      '03264': { sigla: 'MTG-301', subject: 'TALLER DE GRADUACION (MECÁNICA)', areaCode: '88' },
      '03283': { sigla: 'PTG-350', subject: 'TALLER DE GRADUACIÓN (PETROLERA)', areaCode: '88' },
      '03286': { sigla: 'SAL-304', subject: 'MATEMÁTICAS DISCRETAS', areaCode: '88' },
      '03287': { sigla: 'SCC-300', subject: 'CIENCIAS DE LA COMPUTACIÓN', areaCode: '88' },
      '03288': { sigla: 'SAL-301', subject: 'ALGORITMOS Y PROGRAMACIÓN', areaCode: '88' },
      '03289': { sigla: 'SOI-301', subject: 'ORGANIZACIÓN Y ARQUITECTURA DE COMPUTADORAS', areaCode: '88' },
      '03290': { sigla: 'SAL-302', subject: 'ALGORITMOS Y ESTRUCTURA DE DATOS', areaCode: '88' },
      '03292': { sigla: 'SDA-301', subject: 'FUNDAMENTOS DEL DISEÑO INTERACTIVO', areaCode: '88' },
      '03293': { sigla: 'SIS-301', subject: 'BASE DE DATOS', areaCode: '88' },
      '03294': { sigla: 'SOI-302', subject: 'SISTEMAS OPERATIVOS', areaCode: '88' },
      '03295': { sigla: 'SAL-303', subject: 'ALGORITMOS Y COMPLEJIDAD', areaCode: '88' },
      '03296': { sigla: 'SDA-302', subject: 'DESARROLLO DE VIDEOJUEGOS', areaCode: '88' },
      '03297': { sigla: 'SIS-302', subject: 'ADMINISTRACION Y PROGRAMACION DE BASE DE DATOS', areaCode: '88' },
      '03299': { sigla: 'SDA-303', subject: 'DESARROLLO DE APLICACIONES WEB', areaCode: '88' },
      '03300': { sigla: 'SIS-306', subject: 'PROYECTO INTEGRADOR DE DESARROLLO DE SOLUCIONES EMPRESARIALES', areaCode: '88' },
      '03301': { sigla: 'SOI-303', subject: 'COMPUTACIÓN PARALELA Y DISTRIBUIDA', areaCode: '88' },
      '03303': { sigla: 'SAL-306', subject: 'PROGRAMACIÓN LÓGICA Y FUNCIONAL', areaCode: '88' },
      '03304': { sigla: 'SCC-302', subject: 'LENGUAJES FORMALES Y AUTÓMATAS', areaCode: '88' },
      '03305': { sigla: 'SIS-304', subject: 'INGENIERIA DE SOFTWARE', areaCode: '88' },
      '03306': { sigla: 'SOI-304', subject: 'ADMINISTRACIÓN DE SISTEMAS OPERATIVOS', areaCode: '88' },
      '03307': { sigla: 'SOI-305', subject: 'SISTEMA DE INFORMACIÓN GEOGRÁFICA', areaCode: '88' },
      '03309': { sigla: 'SCC-303', subject: 'DISEÑO DE COMPILADORES', areaCode: '88' },
      '03311': { sigla: 'SDA-304', subject: 'PROYECTO DE APLICACIONES MÓVILES', areaCode: '88' },
      '03312': { sigla: 'SES-301', subject: 'ELECTIVA I (SISTEMAS)', areaCode: '88' },
      '03313': { sigla: 'SIS-305', subject: 'CALIDAD Y PRUEBA DE SOFTWARE', areaCode: '88' },
      '03317': { sigla: 'SCC-304', subject: 'INTELIGENCIA ARTIFICIAL', areaCode: '88' },
      '03319': { sigla: 'SES-302', subject: 'ELECTIVA II (SISTEMAS)', areaCode: '88' },
      '03321': { sigla: 'SOI-306', subject: 'INFRAESTRUCTURA DE TI Y TECNOLOGÍAS EMERGENTES', areaCode: '88' },
      '03322': { sigla: 'SES-303', subject: 'ELECTIVA III (SISTEMAS)', areaCode: '88' },
      '03323': { sigla: 'SOI-307', subject: 'GESTIÓN DE SERVICIOS DE TI', areaCode: '88' },
      '03324': { sigla: 'STS-300', subject: 'TALLER DE GRADUACION', areaCode: '88' },
      '03343': { sigla: 'SRA-304', subject: 'REDES INALÁMBRICAS', areaCode: '88' },
      '03347': { sigla: 'STR-300', subject: 'TALLER DE GRADUACIÓN (REDES)', areaCode: '88' },
      '03365': { sigla: 'EAU-307', subject: 'TALLER DE GRADUACIÓN (ELECTRÓNICA Y SISTEMAS)', areaCode: '88' },
      '03467': { sigla: 'PMA-301', subject: 'TALLER DE GRADUACIÓN (ELÉCTRICA)', areaCode: '88' },
      '03469': { sigla: 'SCC-305', subject: 'ANÁLISIS DE DATOS', areaCode: '88' },
      '03471': { sigla: 'SIS-303', subject: 'ANÁLISIS Y MODELADO DE SISTEMAS', areaCode: '88' },
      '03557': { sigla: 'SOB-305', subject: 'INFORMATICA APLICADA', areaCode: '88' },
      '03604': { sigla: 'STI-210', subject: 'SEGURIDAD EN TECNOLOGÍAS DE LA INFORMACIÓN Y NORMATIVIDAD', areaCode: '88' },
      '03605': { sigla: 'RCI-211', subject: 'RIESGO, CONTROLES E IMPLEMENTACIÓN DE UN SGSI', areaCode: '88' },
      '03606': { sigla: 'ETP-212', subject: 'ETHICAL HACKING Y TEST DE PENETRACIÓN', areaCode: '88' },
      '03607': { sigla: 'CGD-213', subject: 'COBIT, GOBIERNO Y DIRECCIÓN DE TI', areaCode: '88' },
      '03608': { sigla: 'AAC-214', subject: 'AUDITORIA DE TI Y TÉCNICAS DE AUDITORIA ASISTIDA POR COMPUTADOR', areaCode: '88' },
      '03609': { sigla: 'PID-215', subject: 'PROCESO DE AUDITORÍA, INFORMES Y DOCUMENTOS DE TRABAJO', areaCode: '88' },
      '04001': { sigla: 'GHT-103', subject: 'HABILIDADES TECNOLÓGICAS', areaCode: '88' },
      '04051': { sigla: 'GCC-101', subject: 'FUNDAMENTOS DE CIENCIAS DE LA COMPUTACIÓN', areaCode: '88' },
      '20202': { sigla: 'INF-001', subject: 'INTRODUCCION A LA INFORMATICA', areaCode: '88' },
      '20269': { sigla: 'DSE-470', subject: 'SEMINARIO ESPECIAL 3', areaCode: '88' },
      '20486': { sigla: 'SIP-450', subject: 'PRACTICAS PROFESIONALES', areaCode: '88' },
      '20496': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '88' },
      '20498': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '88' },

      // 90 - MARKETING
      '00061': { sigla: 'TAD-160', subject: 'ESTUDIOS DE MERCADO', areaCode: '90' },
      '00064': { sigla: 'TAD-200', subject: 'MEZCLA COMERCIAL', areaCode: '90' },
      '00086': { sigla: 'CRE-203', subject: 'TEORIA DE LA CREATIVIDAD', areaCode: '90' },
      '00087': { sigla: 'ACT-130', subject: 'CREATIVIDAD', areaCode: '90' },
      '00097': { sigla: 'DIS-301', subject: 'DISEÑO GRAFICO I', areaCode: '90' },
      '00098': { sigla: 'ADG-110', subject: 'DISEÑO 110', areaCode: '90' },
      '00099': { sigla: 'DIS-401', subject: 'DISEÑO GRAFICO II', areaCode: '90' },
      '00100': { sigla: 'ADG-130', subject: 'DISEÑO 130', areaCode: '90' },
      '00101': { sigla: 'DIS-501', subject: 'DISEÑO GRAFICO III', areaCode: '90' },
      '00102': { sigla: 'DIS-601', subject: 'DISEÑO GRAFICO IV', areaCode: '90' },
      '00103': { sigla: 'DIS-602', subject: 'DISEÑO GRAFICO COMPUTARIZADO', areaCode: '90' },
      '00162': { sigla: 'FOT-505', subject: 'FOTOGRAFIA', areaCode: '90' },
      '00166': { sigla: 'HIS-205', subject: 'HISTORIA DEL ARTE', areaCode: '90' },
      '00169': { sigla: 'IMA-504', subject: 'IMAGEN Y SONIDO', areaCode: '90' },
      '00178': { sigla: 'ATC-280', subject: 'COMUNICACION 280', areaCode: '90' },
      '00200': { sigla: 'LEN-405', subject: 'LENGUAJE DE LA IMAGEN', areaCode: '90' },
      '00235': { sigla: 'AFM-150', subject: 'MARKETING 150', areaCode: '90' },
      '00236': { sigla: 'ATM-160', subject: 'MARKETING 160', areaCode: '90' },
      '00237': { sigla: 'AIN-180', subject: 'INVESTIGACION 180', areaCode: '90' },
      '00238': { sigla: 'APC-210', subject: 'MARKETING 210', areaCode: '90' },
      '00239': { sigla: 'ASC-220', subject: 'MARKETING 220', areaCode: '90' },
      '00270': { sigla: 'APB-240', subject: 'PUBLICIDAD 240', areaCode: '90' },
      '00271': { sigla: 'APB-260', subject: 'PUBLICIDAD 260', areaCode: '90' },
      '00272': { sigla: 'ARU-290', subject: 'REDACCION', areaCode: '90' },
      '00273': { sigla: 'APU-310', subject: 'INVESTIGACION 310', areaCode: '90' },
      '00286': { sigla: 'ARP-320', subject: 'COMUNICACION 320', areaCode: '90' },
      '00298': { sigla: 'SEM-303', subject: 'SEMIOLOGIA', areaCode: '90' },
      '00299': { sigla: 'SEM-606', subject: 'SEMINARIO TALLER DE GRADO', areaCode: '90' },
      '00313': { sigla: 'ASC-190', subject: 'SOCIOLOGIA 190', areaCode: '90' },
      '00329': { sigla: 'TEC-305', subject: 'TEC. DE IMAGEN EN COMUNICACION', areaCode: '90' },
      '00345': { sigla: 'APV-200', subject: 'PSICOLOGIA 200', areaCode: '90' },
      '00346': { sigla: 'VEN-404', subject: 'PSICOLOGIA DE VENTAS', areaCode: '90' },
      '00347': { sigla: 'AEP-200', subject: 'COMUNICACION 200', areaCode: '90' },
      '00348': { sigla: 'AIC-240', subject: 'IMAGEN', areaCode: '90' },
      '00352': { sigla: 'VID-604', subject: 'TELEVISION Y VIDEO', areaCode: '90' },
      '00398': { sigla: 'PUB-503', subject: 'MEDIOS DE PUBLICIDAD', areaCode: '90' },
      '00399': { sigla: 'APT-350', subject: 'SEMINARIO DE GRADO I (MARKETING)', areaCode: '90' },
      '00434': { sigla: 'MER-201', subject: 'MERCADOTECNIA', areaCode: '90' },
      '00458': { sigla: 'AMR-210', subject: 'MARKETING MODERNO 210', areaCode: '90' },
      '00459': { sigla: 'APM-270', subject: 'MARKETING MODERNO 270', areaCode: '90' },
      '00460': { sigla: 'APB-270', subject: 'PUBLICIDAD 270', areaCode: '90' },
      '00461': { sigla: 'ADV-280', subject: 'MARKETING 280', areaCode: '90' },
      '00462': { sigla: 'APB-370', subject: 'PUBLICIDAD 370', areaCode: '90' },
      '00463': { sigla: 'AMI-420', subject: 'MARKETING 420', areaCode: '90' },
      '00465': { sigla: 'AMN-290', subject: 'MARKETING MODERNO 290', areaCode: '90' },
      '00483': { sigla: 'PUB-202', subject: 'PUBLICIDAD', areaCode: '90' },
      '00519': { sigla: 'TAD-170', subject: 'ESTUDIO DEL CONSUMIDOR Y PRODUCTOS', areaCode: '90' },
      '00530': { sigla: 'ATD-480', subject: 'MARKETING 480', areaCode: '90' },
      '00562': { sigla: 'APM-280', subject: 'MARKETING 280', areaCode: '90' },
      '00593': { sigla: 'EMP-130', subject: 'MARKETING OPERATIVO', areaCode: '90' },
      '00595': { sigla: 'MKT-110', subject: 'MERCADOTECNIA I', areaCode: '90' },
      '00644': { sigla: 'PUB-403', subject: 'REDACCION PUBLICITARIA', areaCode: '90' },
      '00691': { sigla: 'HUM-105', subject: 'LENGUAJE', areaCode: '90' },
      '00700': { sigla: 'APO-260', subject: 'PSICOLOGIA 260', areaCode: '90' },
      '00812': { sigla: 'PUB-110', subject: 'TALLER DE PUBLICIDAD', areaCode: '90' },
      '00814': { sigla: 'MKT-120', subject: 'MERCADOTECNIA II', areaCode: '90' },
      '00817': { sigla: 'MKT-130', subject: 'COMPORTAMIENTO DEL CONSUMIDOR', areaCode: '90' },
      '00826': { sigla: 'PUB-120', subject: 'PUBLICIDAD I', areaCode: '90' },
      '00828': { sigla: 'RRP-110', subject: 'RELACIONES INTERPERSONALES DE LA ORGANIZACION', areaCode: '90' },
      '00830': { sigla: 'MKT-140', subject: 'MERCADOTECNIA III', areaCode: '90' },
      '00831': { sigla: 'MKT-210', subject: 'INVESTIGACION DE MERCADOS I', areaCode: '90' },
      '00832': { sigla: 'MKT-220', subject: 'INVESTIGACION DE MERCADOS II', areaCode: '90' },
      '00844': { sigla: 'MKT-520', subject: 'MARKETING ESTRATEGICO', areaCode: '90' },
      '00847': { sigla: 'PUB-230', subject: 'PUBLICIDAD II', areaCode: '90' },
      '00848': { sigla: 'PUB-330', subject: 'PUBLICIDAD III', areaCode: '90' },
      '00854': { sigla: 'MKT-310', subject: 'MERCADOTECNIA DE SERVICIOS', areaCode: '90' },
      '00855': { sigla: 'MKT-330', subject: 'MERCHANDISING', areaCode: '90' },
      '00856': { sigla: 'MKT-340', subject: 'IMAGEN CORPORATIVA', areaCode: '90' },
      '00981': { sigla: 'MKT-550', subject: 'MARKETING FINANCIERO', areaCode: '90' },
      '01088': { sigla: 'EMP-280', subject: 'ESTUDIOS DE MERCADO', areaCode: '90' },
      '01188': { sigla: 'COM-731', subject: 'ELECTIVA I', areaCode: '90' },
      '01189': { sigla: 'COM-732', subject: 'ELECTIVA II', areaCode: '90' },
      '01192': { sigla: 'COM-735', subject: 'ELECTIVA III', areaCode: '90' },
      '03003': { sigla: 'RBA-337', subject: 'METODOLOGÍA DE LA INVESTIGACIÓN', areaCode: '90' },
      '03004': { sigla: 'RBA-337', subject: 'METODOLOGÍA DE INVESTIGACIÓN', areaCode: '90' },
      '03016': { sigla: 'CMB-300', subject: 'FUNDAMENTOS DE MARKETING', areaCode: '90' },
      '03017': { sigla: 'CMB-300', subject: 'FUNDAMENTOS DE MARKETING', areaCode: '90' },
      '03044': { sigla: 'CIM-300', subject: 'INVESTIGACION DE MERCADOS', areaCode: '90' },
      '03045': { sigla: 'CIM-300', subject: 'INVESTIGACION DE MERCADOS', areaCode: '90' },
      '03092': { sigla: 'AFT-303', subject: 'TALLER DE GRADUACION (ADMINISTRACION)', areaCode: '90' },
      '03093': { sigla: 'AFT-303', subject: 'TALLER DE GRADUACION (ADMINISTRACION)', areaCode: '90' },
      '03118': { sigla: 'FAU-307', subject: 'TALLER DE GRADUACION', areaCode: '90' },
      '03119': { sigla: 'FAU-307', subject: 'TALLER DE GRADUACION', areaCode: '90' },
      '03163': { sigla: 'CIM-301', subject: 'COMPORTAMIENTO DEL CONSUMIDOR', areaCode: '90' },
      '03164': { sigla: 'CMB-302', subject: 'ESTRATEGIA DE PRODUCTO Y PRECIO', areaCode: '90' },
      '03165': { sigla: 'CMB-301', subject: 'MARKETING ESTRATEGICO E INNOVACION', areaCode: '90' },
      '03167': { sigla: 'CMB-304', subject: 'ESTRATEGIA DE COMUNICACION', areaCode: '90' },
      '03169': { sigla: 'CME-300', subject: 'MARKETING DIGITAL', areaCode: '90' },
      '03171': { sigla: 'CMB-305', subject: 'PLAN DE MARKETING', areaCode: '90' },
      '03173': { sigla: 'CIM-303', subject: 'TALLER DE GRADUACION (COMERCIAL)', areaCode: '90' },
      '03175': { sigla: 'CPU-301', subject: 'FUNDAMENTOS DE PUBLICIDAD', areaCode: '90' },
      '03176': { sigla: 'CPU-302', subject: 'TECNICAS DE EXPRESION PUBLICITARIA', areaCode: '90' },
      '03177': { sigla: 'CPU-305', subject: 'DISEÑO GRAFICO PUBLICITARIO', areaCode: '90' },
      '03178': { sigla: 'CPU-304', subject: 'MEDIOS PUBLICITARIOS II', areaCode: '90' },
      '03179': { sigla: 'CME-301', subject: 'MARKETING DE SERVICIOS Y RELACIONAL', areaCode: '90' },
      '03180': { sigla: 'CMP-300', subject: 'ELECTIVA I (MARKETING)', areaCode: '90' },
      '03181': { sigla: 'CPU-306', subject: 'GESTION DE CAMPAÑAS PUBLICITARIAS', areaCode: '90' },
      '03182': { sigla: 'CME-302', subject: 'MERCHANDISING', areaCode: '90' },
      '03183': { sigla: 'CMP-301', subject: 'ELECTIVA II (MARKETING)', areaCode: '90' },
      '03184': { sigla: 'CPU-307', subject: 'IMAGEN CORPORATIVA', areaCode: '90' },
      '03185': { sigla: 'CMP-302', subject: 'ELECTIVA III (MARKETING)', areaCode: '90' },
      '03186': { sigla: 'CIM-304', subject: 'TALLER DE GRADUACION (MARKETING)', areaCode: '90' },
      '03203': { sigla: 'TGT-385', subject: 'TALLER DE GRADUACION (TURISMO)', areaCode: '90' },
      '03445': { sigla: 'CPU-303', subject: 'MEDIOS PUBLICITARIOS I', areaCode: '90' },
      '03496': { sigla: 'MIN-101', subject: 'TALLER DE GRADUACIÓN-COMUNICACIÓN', areaCode: '90' },
      '03500': { sigla: 'CPU-301', subject: 'FUNDAMENTOS DE PUBLICIDAD', areaCode: '90' },
      '03507': { sigla: 'CPU-303', subject: 'MEDIOS PUBLICITARIOS I', areaCode: '90' },
      '03512': { sigla: 'CPU-305', subject: 'DISEÑO GRÁFICO PUBLICITARIO', areaCode: '90' },
      '03515': { sigla: 'CPU-307', subject: 'IMAGEN CORPORATIVA', areaCode: '90' },
      '03517': { sigla: 'CME-302', subject: 'MERCHANDISING', areaCode: '90' },
      '03520': { sigla: 'CPU-304', subject: 'MEDIOS PUBLICITARIOS II', areaCode: '90' },
      '03525': { sigla: 'CME-300', subject: 'MARKETING DIGITAL', areaCode: '90' },
      '03529': { sigla: 'MIN-102', subject: 'TALLER DE GRADUACIÓN (COMUNICACIÓN)', areaCode: '90' },
      '03530': { sigla: 'CMB-301', subject: 'MARKETING ESTRATÉGICO E INNOVACIÓN', areaCode: '90' },
      '03531': { sigla: 'CIM-301', subject: 'COMPORTAMIENTO DEL CONSUMIDOR', areaCode: '90' },
      '03532': { sigla: 'CMB-302', subject: 'ESTRATEGIA DE PRODUCTO Y PRECIO', areaCode: '90' },
      '03534': { sigla: 'CMB-305', subject: 'PLAN DE MARKETING', areaCode: '90' },
      '03536': { sigla: 'CIM-303', subject: 'TALLER DE GRADUACIÓN (COMERCIAL)', areaCode: '90' },
      '03545': { sigla: 'FAU-307', subject: 'TALLER DE GRADUACIÓN', areaCode: '90' },
      '03933': { sigla: 'FAU-307', subject: 'TALLER DE GRADUACIÓN', areaCode: '90' },
      '03964': { sigla: 'RBA-337', subject: 'METODOLOGÍA DE LA INVESTIGACIÓN', areaCode: '90' },
      '03965': { sigla: 'RBA-337', subject: 'METODOLOGÍA DE LA INVESTIGACIÓN', areaCode: '90' },
      '03968': { sigla: 'CPU-302', subject: 'TÉCNICAS DE EXPRESIÓN PUBLICITARIA', areaCode: '90' },
      '03969': { sigla: 'CME-301', subject: 'MARKETING DE SERVICIOS Y RELACIONAL', areaCode: '90' },
      '03970': { sigla: 'CPU-307', subject: 'IMAGEN CORPORATIVA', areaCode: '90' },
      '03971': { sigla: 'CIM-304', subject: 'TALLER DE GRADUACIÓN (MARKETING Y PUBLICIDAD)', areaCode: '90' },
      '04056': { sigla: 'KFM-101', subject: 'FUNDAMENTOS DE MARKETING', areaCode: '90' },
      '04057': { sigla: 'BIN-101', subject: 'INTRODUCCIÓN A LA INTELIGENCIA DE NEGOCIOS Y BIG DATA', areaCode: '90' },
      '20130': { sigla: 'MKI-100', subject: 'MARKETING INTERNACIONAL', areaCode: '90' },
      '20623': { sigla: 'PRO-730', subject: 'SEMINARIO DE GRADO', areaCode: '90' },
      '20626': { sigla: 'FEM-01', subject: 'FORMULACION ESTRATEGICA DEL MARKETING', areaCode: '90' },

      // 91 - DISEÑO GRAFICO
      '00117': { sigla: 'INF-204', subject: 'TEORIA DE LA INFORMACION', areaCode: '91' },

      // 94 - REDES
      '00285': { sigla: 'TSI-200', subject: 'INTERCONECTIVIDAD Y REDES', areaCode: '94' },
      '00699': { sigla: 'TEL-290', subject: 'TEORIA DE COMUNICACIONES', areaCode: '94' },
      '00891': { sigla: 'CON-170', subject: 'ELECTIVA I', areaCode: '94' },
      '00892': { sigla: 'RED-120', subject: 'REDES I', areaCode: '94' },
      '00896': { sigla: 'COM-180', subject: 'ELECTIVA II (EMPRENDEDOR I)', areaCode: '94' },
      '00898': { sigla: 'COM-160', subject: 'TOPICOS (ELECTRONICA)', areaCode: '94' },
      '00945': { sigla: 'RED-110', subject: 'COMUNICACION I', areaCode: '94' },
      '00946': { sigla: 'COM-170', subject: 'ELECTIVA I (ELECTRONICA)', areaCode: '94' },
      '01026': { sigla: 'RED-100', subject: 'INSTALACION DE REDES', areaCode: '94' },
      '01029': { sigla: 'RED-130', subject: 'LINEAS Y MEDIOS DE TRANSMISION', areaCode: '94' },
      '01030': { sigla: 'RED-140', subject: 'COMUNICACION II', areaCode: '94' },
      '01031': { sigla: 'RED-150', subject: 'COMUNICACION III', areaCode: '94' },
      '01032': { sigla: 'RED-160', subject: 'REDES II', areaCode: '94' },
      '01033': { sigla: 'RED-170', subject: 'REDES III', areaCode: '94' },
      '01034': { sigla: 'RED-200', subject: 'TALLER DE REDES', areaCode: '94' },
      '01035': { sigla: 'RED-180', subject: 'REDES IV', areaCode: '94' },
      '01036': { sigla: 'RED-190', subject: 'ANTENAS Y SISTEMAS DE RADIO', areaCode: '94' },
      '01090': { sigla: 'SIP-110', subject: 'INTRODUCCION A REDES', areaCode: '94' },
      '01177': { sigla: 'COM-170', subject: 'ELECTIVA I (REDES)', areaCode: '94' },
      '01180': { sigla: 'COM-170', subject: 'ELECTIVA I (SISTEMAS)', areaCode: '94' },
      '01185': { sigla: 'COM-160', subject: 'TOPICOS (REDES)', areaCode: '94' },
      '03291': { sigla: 'SRA-304', subject: 'REDES INALÁMBRICAS', areaCode: '94' },
      '03298': { sigla: 'SRF-301', subject: 'REDES I', areaCode: '94' },
      '03302': { sigla: 'SRF-302', subject: 'REDES II', areaCode: '94' },
      '03314': { sigla: 'SRF-304', subject: 'SEGURIDAD DE LA INFORMACIÓN', areaCode: '94' },
      '03332': { sigla: 'SRF-303', subject: 'DISEÑO DE CABLEADO ESTRUCTURADO', areaCode: '94' },
      '03333': { sigla: 'STF-301', subject: 'FUNDAMENTOS DE COMUNICACIÓN', areaCode: '94' },
      '03334': { sigla: 'SRA-301', subject: 'TELEFONÍA IP Y REDES CONVERGENTES', areaCode: '94' },
      '03335': { sigla: 'SRA-302', subject: 'REDES III', areaCode: '94' },
      '03336': { sigla: 'STF-302', subject: 'COMUNICACIÓN DIGITAL', areaCode: '94' },
      '03337': { sigla: 'STF-303', subject: 'LÍNEAS Y MEDIOS DE TRANSMISIÓN', areaCode: '94' },
      '03338': { sigla: 'SER-301', subject: 'ELECTIVA I (REDES)', areaCode: '94' },
      '03339': { sigla: 'SRA-303', subject: 'REDES IV', areaCode: '94' },
      '03340': { sigla: 'STA-301', subject: 'ANTENAS Y SISTEMAS DE RADIO', areaCode: '94' },
      '03341': { sigla: 'STA-302', subject: 'COMUNICACIÓN ÓPTICA', areaCode: '94' },
      '03342': { sigla: 'SER-302', subject: 'ELECTIVA II (REDES)', areaCode: '94' },
      '03344': { sigla: 'STA-303', subject: 'COMUNICACIÓN SATELITAL', areaCode: '94' },
      '03345': { sigla: 'SER-303', subject: 'ELECTIVA III (REDES)', areaCode: '94' },
      '03346': { sigla: 'SRA-306', subject: 'TALLER DE DISEÑO DE REDES', areaCode: '94' },
      '03547': { sigla: 'STA-304', subject: 'TECNOLOGÍAS MÓVILES', areaCode: '94' },
      '03548': { sigla: 'SRA-305', subject: 'GESTIÓN Y SEGURIDAD DE REDES', areaCode: '94' },
      '03678': { sigla: 'SRF-303', subject: 'CABLEADO ESTRUCTURADO', areaCode: '94' },
      '20494': { sigla: 'COM-200', subject: 'PROYECTO EMPRESARIAL', areaCode: '94' },
      '20500': { sigla: 'COM-180', subject: 'ELECTIVA II(EMP I)', areaCode: '94' },
      '20501': { sigla: 'COM-180', subject: 'ELECTIVA II(EMP I)', areaCode: '94' },
      '20504': { sigla: 'COM-180', subject: 'ELECTIVA II(EMP I)', areaCode: '94' },
      '20505': { sigla: 'COM-190', subject: 'ELECTIVA III(EMP II)', areaCode: '94' },
      '20506': { sigla: 'COM-190', subject: 'ELECTIVA III(EMP II)', areaCode: '94' },
      '20508': { sigla: 'COM-190', subject: 'ELECTIVA III(EMP II)', areaCode: '94' },
      '20510': { sigla: 'COM-190', subject: 'ELECTIVA III(EMP II)', areaCode: '94' },

      // 97 - COMERCIO INTERNACIONAL
      '00517': { sigla: 'TAD-130', subject: 'COMERCIO EXTERIOR', areaCode: '97' },
      '00821': { sigla: 'CIN-110', subject: 'COMERCIO INTERNACIONAL I', areaCode: '97' },
      '00836': { sigla: 'CIN-210', subject: 'COMERCIO INTERNACIONAL II', areaCode: '97' },
      '00850': { sigla: 'CIN-350', subject: 'COMERCIO INTERNACIONAL III', areaCode: '97' },
      '00930': { sigla: 'EMP-240', subject: 'COMERCIO EXTERIOR', areaCode: '97' },
      '00962': { sigla: 'CIN-230', subject: 'NEGOCIACION INTERNACIONAL Y ARBITRAJE', areaCode: '97' },
      '00963': { sigla: 'MKT-280', subject: 'GESTION DE VENTAS INTERNACIONAL', areaCode: '97' },
      '00964': { sigla: 'LEG-210', subject: 'DERECHO INTERNACIONAL', areaCode: '97' },
      '01013': { sigla: 'CIN-320', subject: 'LOGISTICA INTERNACIONAL', areaCode: '97' },
      '01014': { sigla: 'CIN-360', subject: 'MERCADOS INTERNACIONALES', areaCode: '97' },
      '01015': { sigla: 'PRO-920', subject: 'PROYECTO DE EXPORTACION', areaCode: '97' },
      '03033': { sigla: 'CGE-300', subject: 'TEORÍA DEL COMERCIO INTERNACIONAL', areaCode: '97' },
      '03034': { sigla: 'CCT-302', subject: 'INTEGRACION ECONOMICA', areaCode: '97' },
      '03142': { sigla: 'CGO-301', subject: 'INSTRUMENTOS OPERATIVOS DEL COMERCIO INTERNACIONAL', areaCode: '97' },
      '03143': { sigla: 'CGO-302', subject: 'ADUANA', areaCode: '97' },
      '03144': { sigla: 'CCT-303', subject: 'DERECHO INTERNACIONAL', areaCode: '97' },
      '03145': { sigla: 'CGO-304', subject: 'REGIMENES DE EXPORTACION E IMPORTACION', areaCode: '97' },
      '03146': { sigla: 'CGO-306', subject: 'NORMAS DE ORIGEN Y ACUERDOS', areaCode: '97' },
      '03147': { sigla: 'CGO-305', subject: 'NOMENCLATURA ARANCELARIA', areaCode: '97' },
      '03148': { sigla: 'CGO-307', subject: 'LOGISTICA Y DISTRIBUCION FISICA INTERNACIONAL', areaCode: '97' },
      '03149': { sigla: 'CGE-304', subject: 'COMERCIO ELECTRONICO', areaCode: '97' },
      '03150': { sigla: 'CGE-301', subject: 'INTERNACIONALIZACION DE LA EMPRESA', areaCode: '97' },
      '03151': { sigla: 'CCI-300', subject: 'ELECTIVA I (CI)', areaCode: '97' },
      '03152': { sigla: 'CGE-307', subject: 'NEGOCIACIÓN INTERNACIONAL', areaCode: '97' },
      '03153': { sigla: 'CGE-302', subject: 'INVESTIGACION DE MERCADOS INTERNACIONALES', areaCode: '97' },
      '03155': { sigla: 'CGE-303', subject: 'MARKETING INTERNACIONAL', areaCode: '97' },
      '03157': { sigla: 'CCI-301', subject: 'ELECTIVA II (CI)', areaCode: '97' },
      '03158': { sigla: 'CGE-305', subject: 'PLAN DE EXPORTACION', areaCode: '97' },
      '03159': { sigla: 'CCI-302', subject: 'ELECTIVA III (CI)', areaCode: '97' },
      '03160': { sigla: 'CIM-303', subject: 'TALLER DE GRADUACION', areaCode: '97' },
      '03418': { sigla: 'CGE-300', subject: 'TEORIA DEL COMERCIO INTERNACIONAL', areaCode: '97' },
      '03546': { sigla: 'CGE-300', subject: 'TEORIA DEL COMERCIO INTERNACIONAL', areaCode: '97' },
      '03972': { sigla: 'CCT-300', subject: 'INTEGRACIÓN ECONÓMICA', areaCode: '97' },
      '03973': { sigla: 'CGO-300', subject: 'INSTRUMENTOS OPERATIVOS DEL COMERCIO INTERNACIONAL', areaCode: '97' },
      '03974': { sigla: 'CCT-301', subject: 'DERECHO INTERNACIONAL', areaCode: '97' },
      '03975': { sigla: 'CGE-301', subject: 'INTERNACIONALIZACIÓN DE LA EMPRESA', areaCode: '97' },
      '03976': { sigla: 'CGO-301', subject: 'ADUANA', areaCode: '97' },
      '03977': { sigla: 'CGO-302', subject: 'LOGÍSTICA Y DISTRIBUCIÓN FÍSICA INTERNACIONAL', areaCode: '97' },
      '03978': { sigla: 'CGO-303', subject: 'REGIMENES DE EXPORTACIÓN E IMPORTACIÓN', areaCode: '97' },
      '03979': { sigla: 'CGO-304', subject: 'NOMENCLATURA ARANCELARIA', areaCode: '97' },
      '03980': { sigla: 'CGE-302', subject: 'INVESTIGACIÓN DE MERCADOS INTERNACIONALES', areaCode: '97' },
      '03981': { sigla: 'CGE-303', subject: 'MARKETING INTERNACIONAL', areaCode: '97' },
      '03982': { sigla: 'CGO-305', subject: 'NORMAS DE ORIGEN Y ACUERDOS', areaCode: '97' },
      '03983': { sigla: 'CGE-304', subject: 'NEGOCIACIÓN INTERNACIONAL', areaCode: '97' },
      '03984': { sigla: 'CGE-305', subject: 'COMERCIO ELECTRÓNICO', areaCode: '97' },
      '03985': { sigla: 'CGE-306', subject: 'PLAN DE EXPORTACIÓN', areaCode: '97' },
      '03986': { sigla: 'FIN-308', subject: 'FINANZAS INTERNACIONALES', areaCode: '97' },
      '03987': { sigla: 'RIG-366', subject: 'INGLÉS INTERMEDIO', areaCode: '97' },
      '03988': { sigla: 'RIG-368', subject: 'INGLÉS AVANZADO', areaCode: '97' },
      '03989': { sigla: 'CIM-305', subject: 'TALLER DE GRADUACIÓN (COMERCIO INTERNACIONAL)', areaCode: '97' },
      '04058': { sigla: 'ENG-107', subject: 'NEGOCIOS GLOBALES Y COMPETITIVIDAD', areaCode: '97' },
      '20175': { sigla: 'COM-200', subject: 'DISTRIBUCION FISICA Y LOGISTICA INTERNACIONAL', areaCode: '97' },
      '20272': { sigla: 'DAD-190', subject: 'RESOLUCION ALTERNATIVA DE CONFLICTOS', areaCode: '97' },
      '20273': { sigla: 'DPO-540', subject: 'ARBITRAJE INTERNACIONAL', areaCode: '97' },
      '20473': { sigla: 'PRO-730', subject: 'SEMINARIO DE GRADO', areaCode: '97' },

      // 98 - TURISMO
      '00904': { sigla: 'TUR-170', subject: 'ADMINISTRACION DEL TRANSPORTE TURISTICO', areaCode: '98' },
      '00905': { sigla: 'TUR-180', subject: 'ADMINISTRACION HOTELERA I', areaCode: '98' },
      '00906': { sigla: 'TUR-201', subject: 'SISTEMAS DE INFORMACION PARA EL TURISMO', areaCode: '98' },
      '00909': { sigla: 'TUR-200', subject: 'ADMINISTRACION HOTELERA II', areaCode: '98' },
      '00910': { sigla: 'TUR-202', subject: 'ADMINISTRACION DE AGENCIAS DE VIAJES', areaCode: '98' },
      '00911': { sigla: 'PRT-110', subject: 'PROYECTO TURISTICO I', areaCode: '98' },
      '00912': { sigla: 'TUR-203', subject: 'LEGISLACION TURISTICA', areaCode: '98' },
      '00919': { sigla: 'ETR-140', subject: 'CONTABILIDAD DE EMPRESAS HOTELERAS', areaCode: '98' },
      '00920': { sigla: 'ETR-150', subject: 'GESTION DE ALIMENTOS Y BEBIDAS', areaCode: '98' },
      '00986': { sigla: 'TUR-110', subject: 'FUNDAMENTOS DEL TURISMO', areaCode: '98' },
      '00987': { sigla: 'TUR-120', subject: 'DESTINOS TURISTICOS', areaCode: '98' },
      '00988': { sigla: 'TUR-130', subject: 'GESTION AMBIENTAL Y TURISMO SOSTENIBLE', areaCode: '98' },
      '00989': { sigla: 'TUR-140', subject: 'ADMINISTRACION DE OPERACIONES TURISTICAS', areaCode: '98' },
      '00990': { sigla: 'TUR-150', subject: 'GESTION DE CALIDAD DE SERVICIOS TURISTICOS', areaCode: '98' },
      '00991': { sigla: 'TUR-160', subject: 'MARKETING TURISTICO', areaCode: '98' },
      '00993': { sigla: 'TUR-190', subject: 'ADMINISTRACION DE LA RECREACION TURISTICA', areaCode: '98' },
      '00997': { sigla: 'PRT-130', subject: 'PROYECTO TURISTICO II', areaCode: '98' },
      '00998': { sigla: 'ETR-110', subject: 'DESARROLLO TURISTICO', areaCode: '98' },
      '00999': { sigla: 'ETR-120', subject: 'PLANEACION TURISTICA', areaCode: '98' },
      '03011': { sigla: 'TOF-310', subject: 'FUNDAMENTOS DE TURISMO', areaCode: '98' },
      '03021': { sigla: 'TOG-321', subject: 'GEOGRAFÍA Y PATRIMONIO', areaCode: '98' },
      '03037': { sigla: 'TOD-332', subject: 'DESTINO TURISTICO I', areaCode: '98' },
      '03188': { sigla: 'TOD-344', subject: 'DESTINO TURISTICO II', areaCode: '98' },
      '03189': { sigla: 'TAV-350', subject: 'AGENCIA DE VIAJES Y TURISMO', areaCode: '98' },
      '03190': { sigla: 'TAH-351', subject: 'ADMINISTRACION HOTELERA I', areaCode: '98' },
      '03191': { sigla: 'TGL-333', subject: 'LEGISLACION TURISTICA', areaCode: '98' },
      '03192': { sigla: 'TAH-362', subject: 'ADMINISTRACION HOTELERA II', areaCode: '98' },
      '03193': { sigla: 'TAA-364', subject: 'GESTION DE ALIMENTOS Y BEBIDAS', areaCode: '98' },
      '03194': { sigla: 'TOG-375', subject: 'GUIA DE TURISMO', areaCode: '98' },
      '03195': { sigla: 'TET-360', subject: 'ELECTIVA I (TURISMO)', areaCode: '98' },
      '03196': { sigla: 'TGG-371', subject: 'GESTION DE LA CALIDAD TURISTICA', areaCode: '98' },
      '03197': { sigla: 'TGD-372', subject: 'DISEÑO DE PRODUCTOS Y CIRCUITOS TURISTICOS', areaCode: '98' },
      '03198': { sigla: 'TGM-360', subject: 'MARKETING TURISTICO', areaCode: '98' },
      '03199': { sigla: 'TGG-383', subject: 'GESTION DEL TURISMO SOSTENIBLE E INNOVACION', areaCode: '98' },
      '03200': { sigla: 'TGP-384', subject: 'PLANEACION TURISTICA', areaCode: '98' },
      '03201': { sigla: 'TET-371', subject: 'ELECTIVA II (TURISMO)', areaCode: '98' },
      '03202': { sigla: 'TET-382', subject: 'ELECTIVA III (TURISMO)', areaCode: '98' },
      '04025': { sigla: 'GDE-208', subject: 'DESARROLLO EMPRENDEDOR E INNOVACIÓN', areaCode: '98' },
      '04047': { sigla: 'TFT-101', subject: 'FUNDAMENTOS DEL TURISMO', areaCode: '98' },
      '20196': { sigla: 'FOG-002', subject: 'ORGANIZACIÓN PERSONAL', areaCode: '98' },

      // 99 - OTRAS
      '00001': { sigla: 'ADM-001', subject: 'GCIA. Y TOMA DE DEC.', areaCode: '99' },
      '00002': { sigla: 'ADM-004', subject: 'SEMINARIO TALLER DE TESIS', areaCode: '99' },
      '00007': { sigla: 'ADM-301', subject: 'ADMINISTRACION II', areaCode: '99' },
      '00010': { sigla: 'ADM-402', subject: 'ORGANIZACION Y METODOS', areaCode: '99' },
      '00011': { sigla: 'ADM-404', subject: 'ORGANIZACION Y METODOS', areaCode: '99' },
      '00012': { sigla: 'QCA-402', subject: 'QUIMICA INORGANICA', areaCode: '99' },
      '00016': { sigla: 'ADM-601', subject: 'SOCIOLOGIA DE LAS ORGANIZACIONES', areaCode: '99' },
      '00017': { sigla: 'ADM-603', subject: 'ADMINISTRACION ECONOMICO FINANCIERA', areaCode: '99' },
      '00020': { sigla: 'ADM-605', subject: 'ADMINISTRACION DE PERSONAL', areaCode: '99' },
      '00021': { sigla: 'ADM-701', subject: 'PRES. Y CONTROL', areaCode: '99' },
      '00022': { sigla: 'ADM-704', subject: 'ADMINISTRACION PUBLICA', areaCode: '99' },
      '00023': { sigla: 'ADM-705', subject: 'ADMINISTRACION DE LA PRODUCCION', areaCode: '99' },
      '00024': { sigla: 'ADM-801', subject: 'ADMINISTRACION PROYECTOS', areaCode: '99' },
      '00025': { sigla: 'ADM-803', subject: 'FINANZAS PUBLICAS', areaCode: '99' },
      '00026': { sigla: 'ADM-805', subject: 'PLANIFICACION Y ESTRATEGIA EMP.', areaCode: '99' },
      '00028': { sigla: 'MET-501', subject: 'METALURGIA', areaCode: '99' },
      '00030': { sigla: 'AND-306', subject: 'ANALISIS Y DISEÑO DE SISTEMAS', areaCode: '99' },
      '00031': { sigla: 'ARQ-503', subject: 'ARQUITECTURA DE COMPUTADORAS', areaCode: '99' },
      '00033': { sigla: 'AUD-110', subject: 'AUDITORIA DE CAMPO II', areaCode: '99' },
      '00034': { sigla: 'AUD-120', subject: 'AUDITORIA OPERATIVA II', areaCode: '99' },
      '00035': { sigla: 'AUD-130', subject: 'TALLER TRIBUTARIO', areaCode: '99' },
      '00036': { sigla: 'AUD-701', subject: 'AUDITORIA I', areaCode: '99' },
      '00037': { sigla: 'AUD-801', subject: 'AUDITORIA II', areaCode: '99' },
      '00038': { sigla: 'AUD-802', subject: 'AUDITORIA IMPOSITIVA', areaCode: '99' },
      '00039': { sigla: 'AUD-803', subject: 'AUDITORIA GUBERNAMENTAL', areaCode: '99' },
      '00040': { sigla: 'AUD-901', subject: 'AUDITORIA DE CAMPO I', areaCode: '99' },
      '00041': { sigla: 'AUD-902', subject: 'AUDITORIA OPERATIVA I', areaCode: '99' },
      '00042': { sigla: 'AUT-905', subject: 'AUTOMOTIZACION INDUSTRIAL', areaCode: '99' },
      '00043': { sigla: 'BAD-401', subject: 'BASE DE DATOS I', areaCode: '99' },
      '00044': { sigla: 'BAD-501', subject: 'BASE DE DATOS II', areaCode: '99' },
      '00047': { sigla: 'CEE-704', subject: 'CENTRALES ELECTRICAS', areaCode: '99' },
      '00049': { sigla: 'CIR-105', subject: 'CIRCUITOS ELECTRICOS', areaCode: '99' },
      '00081': { sigla: 'CON-603', subject: 'CONTABILIDAD GERENCIAL', areaCode: '99' },
      '01361': { sigla: 'GTH-113', subject: 'GESTIÓN DEL TALENTO HUMANO, COMPETENCIAS Y LIDERAZGO', areaCode: '99' },
      '03316': { sigla: 'TDCO-31', subject: 'LEGISLACIÓN PARA INGENIEROS', areaCode: '99' },
      '20001': { sigla: 'CAD-110', subject: 'ADMINISTRACION GENERAL', areaCode: '99' },
      '20025': { sigla: 'DPN-430', subject: 'PLAN DE NEGOCIOS', areaCode: '99' },
      '20304': { sigla: 'PAD-101', subject: 'ADMINISTRACION CONTEMPORANEA', areaCode: '99' },
      '20446': { sigla: 'PTF-208', subject: 'EXAMEN DE GRADO', areaCode: '99' },
      '20515': { sigla: 'TRA-004', subject: 'TALLER DE ELABORACIÓN DE PROYECTO FINAL', areaCode: '99' },
      '20608': { sigla: 'INC-01', subject: 'INTRODUCCION A LAS TELECOMUNICACIONES', areaCode: '99' },
      '20615': { sigla: 'TFN-01', subject: 'METODOLOGIA (MODULO TRANSVERSAL)', areaCode: '99' },
      '22829': { sigla: 'AAE-101', subject: 'ANÁLISIS ESTRATÉGICO DEL ENTORNO', areaCode: '99' },
      '28871': { sigla: 'ING-120', subject: 'EXAMEN DE NIVEL', areaCode: '99' }
    });

    function normalizeSubjectCode(raw) {
      return String(raw || '').replace(/\D/g, '').slice(0, 5);
    }

   function applySubjectAutocompleteToRow(row) {
      if (!row) return;
      const codeInput = row.querySelector('[data-field="code"]');
      const subjectInput = row.querySelector('[data-field="subject"]');
      const siglaInput = row.querySelector('[data-field="sigla"]');
      if (!codeInput || !subjectInput) return;

      const cleanCode = normalizeSubjectCode(codeInput.value);
      codeInput.value = cleanCode;
      if (cleanCode.length !== 5) return;

      const entry = SUBJECT_CATALOG_BY_CODE[cleanCode];
      if (!entry) return;

      subjectInput.value = entry.subject;
      if (siglaInput && !siglaInput.value.trim()) {
        siglaInput.value = entry.sigla;
      }

      const areaSelect = document.getElementById('notice-area');
      const linkedCareer = AREA_CODE_TO_CAREER[entry.areaCode];
      if (areaSelect && linkedCareer && !areaSelect.value) {
        const matchedOption = Array.from(areaSelect.options).find((opt) => opt.value === linkedCareer);
        if (matchedOption) {
          areaSelect.value = linkedCareer;
          applyCareerHead();
        }
      }
    }
    const actionStyles = {
      Apertura: { badge: 'badge-open', icon: '↗', iconClass: 'icon-open' },
      Cierre: { badge: 'badge-close', icon: '×', iconClass: 'icon-close' },
      'Unificación': { badge: 'badge-merge', icon: '⇄', iconClass: 'icon-merge' },
      'Reactivación': { badge: 'badge-reactivate', icon: '↻', iconClass: 'icon-reactivate' }
    };

    let notices = [];
    let currentUserProfile = { uid: '', name: 'Invitado', role: 'Asesor', email: '' };
    let editingNoticeId = null;
    let courseRowSequence = 0;
    let initialSnapshotDone = false;
    let db = null;
    let auth = null;

    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);

    function normalizeAffectedStudentCode(value) {
      const cleaned = String(value)
        .toUpperCase()
        .replace(/[^0-9A]/g, '')
        .replace(/^0+/, '');

      let code = '';
      for (const character of cleaned) {
        if (/\d/.test(character) && code.length < 6 && !code.endsWith('A')) {
          code += character;
        } else if (character === 'A' && code.length === 5) {
          code += character;
        }
      }
      return code;
    }

    const formatDate = (iso) => {
      if (!iso) return 'Sin fecha';
      return new Intl.DateTimeFormat('es-BO', { day: '2-digit', month: 'short', year: 'numeric' })
        .format(new Date(`${iso}T12:00:00`));
    };

    const localDateISO = () => {
      const date = new Date();
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };

    let toastTimer;
    let pendingToastMessage = '';
    function showToast(message) {
      const toast = document.getElementById('toast');
      if (toast.classList.contains('toast-notice') && toast.classList.contains('show')) {
        pendingToastMessage = message;
        return;
      }
      toast.classList.remove('toast-notice');
      toast.textContent = message;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
    }

    function confirmNoticeDeletion(notice) {
      const dialog = document.getElementById('delete-notice-dialog');
      if (!dialog) return Promise.resolve(false);

      document.getElementById('delete-notice-action').textContent = normalizeLegacyText(notice?.action || 'Aviso');
      document.getElementById('delete-notice-title').textContent = normalizeLegacyText(notice?.title || 'Anuncio académico');
      document.getElementById('delete-notice-date').textContent = notice?.date || 'Sin fecha';

      return new Promise((resolve) => {
        const cancelButton = document.getElementById('delete-notice-cancel');
        const confirmButton = document.getElementById('delete-notice-confirm');
        const finish = (confirmed) => {
          dialog.close();
          resolve(confirmed);
        };
        cancelButton.onclick = () => finish(false);
        confirmButton.onclick = () => finish(true);
        dialog.oncancel = (event) => {
          event.preventDefault();
          finish(false);
        };
        dialog.showModal();
      });
    }
    function showNoticeToast(notice, label) {
      const toast = document.getElementById('toast');
      const courses = (notice.courses || []).map((course) => {
        const facts = [
          ['C\u00f3digo', course.code],
          ['Sigla / grupo', [course.sigla, course.group].filter(Boolean).join(' / ')],
          ['Turno', course.turn],
          ['Materia', course.subject],
          ['Horario', course.schedule],
          ['Aula', course.room],
          ['Inscritos', course.enrolled],
          ['Acci\u00f3n', course.action || notice.action]
        ].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '');
        const factsMarkup = facts.map(([key, value]) =>
          `<span><strong>${escapeHtml(key)}:</strong> ${escapeHtml(value)}</span>`
        ).join('');
        return `
          <div class="toast-notice-course">
            <strong class="toast-notice-course-name">${escapeHtml(course.subject || course.sigla || 'Grupo acad\u00e9mico')}</strong>
            <div class="toast-notice-course-facts">${factsMarkup}</div>
            ${course.observations ? `<p class="toast-notice-observation"><strong>Observaci\u00f3n:</strong> ${escapeHtml(course.observations)}</p>` : ''}
          </div>`;
      }).join('');
      const affectedStudentCount = (notice.affectedStudents || []).length;
      toast.innerHTML = `
        <div class="toast-notice-head">
          <span class="toast-notice-label">${escapeHtml(label)} - ${escapeHtml(notice.action)}</span>
          <button class="toast-notice-close" type="button" data-toast-close aria-label="Cerrar notificaci\u00f3n">&times;</button>
        </div>
        <div class="toast-notice-body">
          <h2 class="toast-notice-title">${escapeHtml(notice.title)}</h2>
          <p class="toast-notice-summary"><strong>${escapeHtml(notice.area || '\u00c1rea no especificada')}</strong> | Responsable: ${escapeHtml(notice.owner || 'No indicado')}<br>Periodo: ${escapeHtml(notice.period)} | M\u00f3dulo: ${escapeHtml(notice.module)}<br>Vigencia: ${formatDate(notice.effective || notice.date)}</p>
          <div class="toast-notice-courses">${courses || '<p class="toast-notice-summary">No se detallaron materias o grupos.</p>'}</div>
          <div class="toast-notice-footer">${escapeHtml(notice.audience || 'Asesores y Asesores Especiales')}${affectedStudentCount ? ` | ${affectedStudentCount} estudiante(s) con seguimiento` : ''}</div>
        </div>`;
      toast.classList.add('toast-notice', 'show');
      clearTimeout(toastTimer);
      toast.querySelector('[data-toast-close]').addEventListener('click', () => {
        clearTimeout(toastTimer);
        toast.classList.remove('show', 'toast-notice');
        toast.textContent = '';
        const pendingMessage = pendingToastMessage;
        pendingToastMessage = '';
        if (pendingMessage) showToast(pendingMessage);
      });
    }

    function isAdmin() {
      return currentUserProfile.role === 'Administrador';
    }
    function updateHeaderFirebaseStatus(isConnected, isConnecting = false, permissionDenied = false) {
      const dot = document.getElementById('header-firebase-dot');
      const label = document.getElementById('header-firebase-label');
      dot.classList.toggle('is-live', isConnected);
      dot.classList.toggle('is-offline', !isConnected && !isConnecting);
      label.textContent = isConnected ? 'Firebase Live' : permissionDenied ? 'Permiso denegado' : isConnecting ? 'Firebase conectando' : 'Sin conexión';
    }

    function setNoticesConnectionState(status) {
      const note = document.querySelector('.demo-note');
      const states = {
        connecting: {
          icon: '…', title: 'Conectando con Firestore.', detail: 'Cargando avisos académicos.' ,
          background: '#fffbeb', border: '#fde68a', color: '#854d0e'
        },
        connected: {
          icon: '✓', title: 'Avisos académicos sincronizados con el SAE.', detail: 'Los cambios se guardan en Firestore y se notifican en tiempo real a los asesores.',
          background: '#f0fdf4', border: '#bbf7d0', color: '#166534'
        },
        denied: {
          icon: '!', title: 'Firestore rechazó el acceso a los avisos.', detail: 'Publique reglas que permitan leer la colección avisos_academicos a los usuarios autenticados autorizados.',
          background: '#fff1f2', border: '#fecdd3', color: '#9f1239'
        },
        offline: {
          icon: '!', title: 'No hay conexión con Firestore.', detail: 'Revise la conexión e inténtelo de nuevo.',
          background: '#fff1f2', border: '#fecdd3', color: '#9f1239'
        }
      }[status];
      updateHeaderFirebaseStatus(status === 'connected', status === 'connecting', status === 'denied');
      note.style.background = states.background;
      note.style.borderColor = states.border;
      note.style.color = states.color;
      note.innerHTML = '<span aria-hidden="true">' + states.icon + '</span><div><strong>' + states.title + '</strong> ' + states.detail + '</div>';
    }

    function actionBadge(action) {
      const style = actionStyles[action] || actionStyles.Apertura;
      return `<span class="badge ${style.badge}">${escapeHtml(action)}</span>`;
    }

    function formatCourseLabel(course) {
      return [course.sigla, course.group, course.turn, course.subject, course.code ? `Código ${course.code}` : '']
        .filter(Boolean)
        .join(' · ');
    }

    function getAffectedCourseLabel(notice, student) {
      const course = (notice.courses || []).find((item) => item.id === student.affectedCourseId);
      return course ? formatCourseLabel(course) : (student.subject || 'Grupo no especificado');
    }

    function renderFeed() {
      const qText = document.getElementById('search-notices').value.trim().toLowerCase();
      const action = document.getElementById('filter-action').value;
      const filtered = notices.filter((notice) => {
        const courses = (notice.courses || []).map((course) => `${course.code} ${course.sigla} ${course.subject} ${course.group} ${course.turn}`).join(' ');
        const students = (notice.affectedStudents || [])
          .map((student) => `${student.registration} ${student.fullName} ${student.phone} ${student.contactStatus} ${student.destination}`)
          .join(' ');
        const searchable = `${notice.title} ${notice.area} ${notice.owner} ${courses} ${students}`.toLowerCase();
        return (!action || notice.action === action) && (!qText || searchable.includes(qText));
      }).sort((a, b) => (b.updatedAtMillis || b.createdAtMillis || 0) - (a.updatedAtMillis || a.createdAtMillis || 0));

      document.getElementById('notice-feed').innerHTML = filtered.map((notice) => {
        const style = actionStyles[notice.action] || actionStyles.Apertura;
        const courses = notice.courses || [];
        const affectedStudentCount = (notice.affectedStudents || []).length;
        const courseTags = courses.slice(0, 3).map((course) =>
          `<span class="course-chip">${escapeHtml(course.sigla)} \u00b7 ${escapeHtml(course.group || 'Sin grupo')}</span>`
        ).join('');

        return `
          <article class="notice">
            <div class="notice-icon ${style.iconClass}" aria-hidden="true">${style.icon}</div>
            <div class="notice-main">
              <div class="notice-meta">${actionBadge(notice.action)}<span class="badge badge-neutral">${escapeHtml(notice.period)}</span><span class="badge badge-neutral">M\u00f3dulo ${escapeHtml(notice.module)}</span></div>
              <h3 class="notice-title">${escapeHtml(notice.title)}</h3>
              <p class="notice-description">${escapeHtml(notice.area)} \u00b7 Responsable: ${escapeHtml(notice.owner)} \u00b7 Vigencia ${formatDate(notice.effective || notice.date)}</p>
              <div class="notice-course-preview">${courseTags}${courses.length > 3 ? `<span class="course-chip">+${courses.length - 3} m\u00e1s</span>` : ''}</div>
              <div class="notice-footer"><span>&#9635; ${formatDate(notice.date)}</span><span>&#9673; ${courses.length} grupo(s)</span>${affectedStudentCount ? `<span>&#9678; ${affectedStudentCount} estudiante(s)</span>` : ''}<span>&#9678; Todos los asesores</span></div>
            </div>
            <div class="notice-action" style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="button button-light" type="button" data-detail="${escapeHtml(notice.id)}">Ver detalles &rarr;</button>
              ${isAdmin() ? `<button class="button button-light" type="button" data-edit="${escapeHtml(notice.id)}">Editar</button>` : ''}
              ${isAdmin() ? `<button class="button button-light" style="color:#b42336" type="button" data-delete="${escapeHtml(notice.id)}">Eliminar</button>` : ''}
            </div>
          </article>`;
      }).join('');

      document.getElementById('empty-feed').style.display = filtered.length ? 'none' : 'block';
      document.getElementById('stat-notices').textContent = notices.length;
      document.getElementById('stat-open').textContent = notices.filter((notice) => notice.action === 'Apertura').length;
      document.getElementById('stat-close').textContent = notices.filter((notice) => notice.action === 'Cierre').length;
      document.getElementById('stat-courses').textContent = notices.reduce((count, notice) => count + (notice.courses || []).length, 0);
      applyRolePermissionsUI();
    }

    function getFilteredNotices() {
      const action = document.getElementById('report-action').value;
      const from = document.getElementById('report-from').value;
      const to = document.getElementById('report-to').value;
      return notices.filter((notice) =>
        (!action || notice.action === action)
        && (!from || notice.date >= from)
        && (!to || notice.date <= to)
      ).sort((a, b) => b.date.localeCompare(a.date));
    }

    function renderReport() {
      const filtered = getFilteredNotices();
      const categories = ['Apertura', 'Cierre', 'Unificación', 'Reactivación'];
      document.getElementById('report-cards').innerHTML = categories.map((category) => {
        const count = filtered.filter((notice) => notice.action === category)
          .reduce((sum, notice) => sum + (notice.courses || []).length, 0);
        return `<div class="report-card">${actionBadge(category)}<strong>${count}</strong><span>grupos con ${escapeHtml(category.toLowerCase())}</span></div>`;
      }).join('');

      document.getElementById('report-table').innerHTML = filtered.map((notice) => `
        <tr>
          <td>${formatDate(notice.date)}</td>
          <td>${actionBadge(notice.action)}</td>
          <td><strong>${escapeHtml(notice.title)}</strong></td>
          <td>${escapeHtml(notice.period)} · Módulo ${escapeHtml(notice.module)}</td>
          <td>${escapeHtml(notice.area)}</td>
          <td>${(notice.courses || []).length}</td>
        </tr>`).join('');
      document.getElementById('empty-report').style.display = filtered.length ? 'none' : 'block';

      const affectedStudents = filtered.reduce((items, notice) => {
        if (['Cierre', 'Unificación'].includes(notice.action)) {
          (notice.affectedStudents || []).forEach((student) => items.push({ student, notice }));
        }
        return items;
      }, []);

      document.getElementById('affected-student-count').textContent =
        `${affectedStudents.length} estudiante${affectedStudents.length === 1 ? '' : 's'}`;
      document.getElementById('export-students-report').disabled = affectedStudents.length === 0;
      document.getElementById('affected-students-table').innerHTML = affectedStudents.map(({ notice, student }) => `
        <tr>
          <td>${formatDate(notice.date)}</td>
          <td>${actionBadge(notice.action)}</td>
          <td>${escapeHtml(getAffectedCourseLabel(notice, student))}</td>
          <td><strong>${escapeHtml(student.registration)}</strong></td>
          <td>${escapeHtml(student.fullName)}</td>
          <td>${escapeHtml(student.phone || 'Sin número')}</td>
          <td>${escapeHtml(student.contactStatus)}</td>
          <td>${escapeHtml(student.destination || 'No aplica')}</td>
          <td>${escapeHtml(notice.title)}</td>
        </tr>`).join('');
      document.getElementById('empty-affected-students').style.display =
        affectedStudents.length ? 'none' : 'block';
    }

    function setView(view) {
      const showReport = view === 'report';
      document.getElementById('feed-view').classList.toggle('hidden', showReport);
      document.getElementById('report-view').classList.toggle('hidden', !showReport);
      document.querySelectorAll('.section-tab').forEach((tab) => {
        tab.classList.toggle('active', tab.dataset.view === view);
      });
      if (showReport) renderReport();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function openDetails(id) {
      const notice = notices.find((item) => item.id === id);
      if (!notice) return;
      const courses = (notice.courses || []).map((course) => `
        <tr>
          <td>${escapeHtml(course.code)}</td>
          <td><strong>${escapeHtml(course.sigla)}</strong><br>${escapeHtml(course.group || '—')}</td>
          <td>${escapeHtml(course.subject)}</td>
          <td>${escapeHtml(course.turn || '—')}</td>
          <td>${escapeHtml(course.schedule).replace(/\r?\n/g, '<br>')}<br>Aula: ${escapeHtml(course.room || 'No indicada')}</td>
          <td>${escapeHtml(course.enrolled || '0')}</td>
          <td>${escapeHtml(course.action || notice.action)}${course.observations ? `<br><span style="color:#64748b">${escapeHtml(course.observations)}</span>` : ''}</td>
        </tr>`).join('');
      const affectedStudents = notice.affectedStudents || [];
      const studentRows = affectedStudents.map((student) => `
        <tr>
          <td>${escapeHtml(getAffectedCourseLabel(notice, student))}</td>
          <td><strong>${escapeHtml(student.registration)}</strong></td>
          <td>${escapeHtml(student.fullName)}</td>
          <td>${escapeHtml(student.phone || 'Sin número')}</td>
          <td>${escapeHtml(student.contactStatus)}</td>
          <td>${escapeHtml(student.destination || 'No aplica')}</td>
        </tr>`).join('');
      const studentsSection = affectedStudents.length ? `
        <h3 class="form-section-title">Estudiantes afectados (${affectedStudents.length})</h3>
        <div class="table-wrap"><table class="student-report-table">
          <thead><tr><th>Grupo afectado</th><th>Registro</th><th>Nombre completo</th><th>Teléfono</th><th>Seguimiento</th><th>Se incorporará a</th></tr></thead>
          <tbody>${studentRows}</tbody>
        </table></div>` : '';

      document.getElementById('detail-title').textContent = notice.title;
      document.getElementById('edit-notice-button').dataset.noticeId = notice.id;
      document.getElementById('detail-body').innerHTML = `
        <div class="detail-meta">
          <div><span>Acción</span><strong>${escapeHtml(notice.action)}</strong></div>
          <div><span>Periodo / módulo</span><strong>${escapeHtml(notice.period)} · ${escapeHtml(notice.module)}</strong></div>
          <div><span>Área</span><strong>${escapeHtml(notice.area)}</strong></div>
          <div><span>Vigencia</span><strong>${formatDate(notice.effective || notice.date)}</strong></div>
          <div><span>Fecha del aviso</span><strong>${formatDate(notice.date)}</strong></div>
          <div><span>Responsable</span><strong>${escapeHtml(notice.owner)}</strong></div>
          <div><span>Destinatarios</span><strong>${escapeHtml(notice.audience || 'Asesores y Asesores Especiales')}</strong></div>
          <div><span>Grupos incluidos</span><strong>${(notice.courses || []).length}</strong></div>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Código</th><th>Sigla / grupo</th><th>Materia</th><th>Turno</th><th>Horario / aula</th><th>Inscritos</th><th>Acción / observación</th></tr></thead>
          <tbody>${courses}</tbody>
        </table></div>
        ${studentsSection}`;
      applyRolePermissionsUI();
      document.getElementById('detail-dialog').showModal();
    }

    function updateCourseSchedule(row, scheduleToPreserve = '') {
      const turn = row.querySelector('[data-field="turn"]').value;
      const schedule = row.querySelector('[data-field="schedule"]');
      const times = COURSE_TURN_SCHEDULES[turn] || [];
      const legacySchedule = scheduleToPreserve || (turn === '__legacy__' ? row.dataset.legacySchedule : '');
      schedule.replaceChildren(new Option('Selecciona un horario', ''));
      schedule.disabled = !times.length && turn !== '__legacy__';

      if (turn === '__legacy__') {
        if (legacySchedule) {
          const option = document.createElement('option');
          option.value = legacySchedule;
          option.textContent = `Horario anterior: ${legacySchedule.replace(/\s+/g, ' ')}`;
          schedule.appendChild(option);
          schedule.value = legacySchedule;
          schedule.disabled = false;
        } else {
          schedule.disabled = true;
        }
        return;
      }

      times.forEach((time) => {
        const option = document.createElement('option');
        option.value = time;
        option.textContent = time;
        schedule.appendChild(option);
      });

      if (legacySchedule && !times.includes(legacySchedule)) {
        const option = document.createElement('option');
        option.value = legacySchedule;
        option.textContent = `Horario anterior: ${legacySchedule.replace(/\s+/g, ' ')}`;
        schedule.appendChild(option);
      }
      if (legacySchedule) schedule.value = legacySchedule;
    }

    function courseRow(course = {}) {
      const row = document.createElement('div');
      row.className = 'course-row';
      row.dataset.courseId = course.id || `course-${Date.now()}-${++courseRowSequence}`;
      row.dataset.legacySchedule = course.schedule || '';
      const hasKnownTurn = Boolean(course.turn && COURSE_TURN_SCHEDULES[course.turn]);
      const preserveLegacySchedule = Boolean(course.schedule) && !hasKnownTurn;
      const selectedTurn = hasKnownTurn ? course.turn : (preserveLegacySchedule ? '__legacy__' : '');
      row.innerHTML = `
        <div class="course-row-head"><strong>Detalle de materia / grupo</strong><button type="button" class="remove-row">Quitar</button></div>
        <div class="field-grid">
          <div class="field-wrap"><label>Código de materia (5 dígitos)</label><input class="field" data-field="code" value="${escapeHtml(course.code)}" inputmode="numeric" pattern="[0-9]{5}" minlength="5" maxlength="5" title="Ingresa exactamente 5 dígitos." placeholder="Ej. 03000" required></div>
          <div class="field-wrap"><label>Sigla</label><input class="field" data-field="sigla" value="${escapeHtml(course.sigla)}" placeholder="Ej. PAT-305" required></div>
          <div class="field-wrap"><label>Grupo</label><input class="field" data-field="group" value="${escapeHtml(course.group)}" placeholder="Ej. 10"></div>
          <div class="field-wrap"><label>Inscritos</label><input class="field" data-field="enrolled" type="number" min="0" value="${escapeHtml(course.enrolled ?? '0')}"></div>
          <div class="field-wrap"><label>Turno</label><select class="field" data-field="turn" required>
            <option value="">Selecciona un turno</option>
            <option value="Turno Mañana" ${selectedTurn === 'Turno Mañana' ? 'selected' : ''}>Turno Mañana</option>
            <option value="Turno Tarde" ${selectedTurn === 'Turno Tarde' ? 'selected' : ''}>Turno Tarde</option>
            <option value="Turno Noche" ${selectedTurn === 'Turno Noche' ? 'selected' : ''}>Turno Noche</option>
            <option value="Turno Semi" ${selectedTurn === 'Turno Semi' ? 'selected' : ''}>Turno Semi</option>
            ${preserveLegacySchedule ? '<option value="__legacy__" selected>Horario anterior (mantener)</option>' : ''}
          </select></div>
          <div class="field-wrap" style="grid-column:span 2"><label>Materia</label><input class="field" data-field="subject" value="${escapeHtml(course.subject)}" placeholder="Nombre de la materia" required></div>
          <div class="field-wrap" style="grid-column:span 2"><label>Horario asignado</label><select class="field" data-field="schedule" required disabled><option value="">Selecciona primero el turno</option></select></div>
          <div class="field-wrap"><label>Aula</label><input class="field" data-field="room" value="${escapeHtml(course.room)}" placeholder="Ej. E-205"></div>
          <div class="field-wrap" style="grid-column:span 4"><label>Observaciones / materia relacionada</label><input class="field" data-field="observations" value="${escapeHtml(course.observations)}" placeholder="Paralelo con código, nuevo grupo, detalle del cambio..."></div>
        </div>`;
      if (hasKnownTurn || preserveLegacySchedule) updateCourseSchedule(row, course.schedule || '');
      return row;
    }

    function updateAffectedCourseOptions() {
      const courses = Array.from(document.querySelectorAll('.course-row')).map((row) => {
        const value = (name) => row.querySelector(`[data-field="${name}"]`).value.trim();
        const course = {
          id: row.dataset.courseId,
          code: value('code'),
          sigla: value('sigla'),
          group: value('group'),
          subject: value('subject'),
          turn: value('turn') === '__legacy__' ? '' : value('turn')
        };
        return { ...course, label: formatCourseLabel(course) || 'Materia / grupo pendiente de completar' };
      });

      document.querySelectorAll('[data-student-field="affectedCourseId"]').forEach((select) => {
        const studentRow = select.closest('.student-row');
        const selectedId = select.value || studentRow.dataset.affectedCourseId;
        select.innerHTML = '<option value="">Selecciona la materia o grupo afectado</option>'
          + courses.map((course) => `<option value="${escapeHtml(course.id)}">${escapeHtml(course.label)}</option>`).join('');
        if (courses.some((course) => course.id === selectedId)) select.value = selectedId;
        studentRow.dataset.affectedCourseId = select.value;
      });
    }

    function updateStudentContactFields(row) {
      const status = row.querySelector('[data-student-field="contactStatus"]').value;
      const phone = row.querySelector('[data-student-field="phone"]');
      const hasNoPhone = status === 'No tiene número de teléfono / Numero incorrecto';
      phone.disabled = hasNoPhone;
      phone.required = ['Se llamó para informar', 'No contestó'].includes(status);
      phone.placeholder = hasNoPhone ? 'No tiene número registrado' : 'Número de teléfono';
      if (hasNoPhone) phone.value = '';
    }

    function updateStudentDestinationRequirement() {
      const isUnification = document.getElementById('notice-action').value === 'Unificación';
      document.querySelectorAll('[data-student-field="destination"]').forEach((input) => {
        input.required = isUnification;
        input.placeholder = isUnification
          ? 'Materia o grupo donde se incorporará'
          : 'Materia o grupo de destino (si aplica)';
        input.closest('.field-wrap').querySelector('[data-student-label="destination"]').textContent =
          isUnification ? 'Materia o grupo de incorporación (requerido)' : 'Materia o grupo de incorporación (si aplica)';
      });
    }

    function affectedStudentRow(student = {}) {
      const row = document.createElement('div');
      row.className = 'student-row';
      row.innerHTML = `
        <div class="course-row-head">
          <strong>Estudiante y seguimiento</strong>
          <button type="button" class="remove-row remove-student-row">Quitar</button>
        </div>
        <div class="field-grid">
          <div class="field-wrap"><label>Materia o grupo afectado</label><select class="field" data-student-field="affectedCourseId" aria-label="Materia o grupo afectado" required><option value="">Selecciona la materia o grupo afectado</option></select></div>
          <div class="field-wrap"><label>Registro del estudiante</label><input class="field" data-student-field="registration" aria-label="Registro del estudiante" value="${escapeHtml(student.registration)}" inputmode="text" maxlength="12" pattern="(?:[0-9]{4,6}|[0-9]{5}A)" title="Ingresa el registro como en Atenciones: 4–6 dígitos o 5 dígitos seguidos de A." placeholder="Ej. 12345A" required /></div>
          <div class="field-wrap"><label>Nombre completo</label><input class="field" data-student-field="fullName" aria-label="Nombre completo del estudiante" value="${escapeHtml(student.fullName)}" placeholder="Nombre y apellidos" required /></div>
          <div class="field-wrap"><label>Número de teléfono</label><input class="field" data-student-field="phone" aria-label="Número de teléfono del estudiante" type="tel" value="${escapeHtml(student.phone)}" placeholder="Número de teléfono" /></div>
          <div class="field-wrap"><label>Seguimiento de contacto</label><select class="field" data-student-field="contactStatus" aria-label="Seguimiento de contacto" required>
            <option value="">Selecciona el resultado</option>
            <option value="Se llamó para informar" ${student.contactStatus === 'Se llamó para informar' ? 'selected' : ''}>Se llamó para informar</option>
            <option value="No contestó" ${student.contactStatus === 'No contestó' ? 'selected' : ''}>No contestó</option>
            <option value="No tiene número de teléfono / Numero incorrecto" ${student.contactStatus === 'No tiene número de teléfono / Numero incorrecto' ? 'selected' : ''}>No tiene número de teléfono / Numero incorrecto</option>
          </select></div>
          <div class="field-wrap"><label data-student-label="destination">Materia o grupo de incorporación</label><input class="field" data-student-field="destination" aria-label="Materia o grupo donde se incorporará" value="${escapeHtml(student.destination)}" placeholder="Materia o grupo de destino (si aplica)" /></div>
        </div>`;
      row.dataset.affectedCourseId = student.affectedCourseId || '';
      updateStudentContactFields(row);
      return row;
    }

    function updateAffectedStudentsVisibility() {
      const isApplicable = ['Cierre', 'Unificación'].includes(
        document.getElementById('notice-action').value
      );
      const section = document.getElementById('affected-students-section');
      section.classList.toggle('hidden', !isApplicable);
      if (!isApplicable) {
        document.getElementById('affected-student-rows').replaceChildren();
      }
      updateAffectedCourseOptions();
      updateStudentDestinationRequirement();
    }

    function getAcademicPeriod(isoDate = localDateISO()) {
      const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(isoDate || '') ? isoDate : localDateISO();
      const [year, month] = dateValue.split('-').map(Number);
      return `${month <= 6 ? 'I' : 'II'}-${year}`;
    }

   function updateNoticePeriod(forceAuto = false) {
      const periodInput = document.getElementById('notice-period');
      const dateInput = document.getElementById('notice-date');
      if (!periodInput || !dateInput) return;
      if (!forceAuto && periodInput.dataset.manual === 'true' && periodInput.value.trim() !== '') return;
      periodInput.value = getAcademicPeriod(dateInput.value);
      periodInput.dataset.manual = 'false';
    }

    function applyCareerHead(preserveManualValue = false) {
      const area = document.getElementById('notice-area').value;
      const owner = document.getElementById('notice-owner');
      const assignedHead = CAREER_HEADS[area];
      owner.readOnly = Boolean(assignedHead);
      if (assignedHead) owner.value = assignedHead;
      else if (!preserveManualValue) owner.value = '';
      owner.placeholder = assignedHead ? 'Jefe asignado automáticamente' : 'Ingrese el responsable';
    }
function resetComposeForm() {
      const areaField = document.getElementById('notice-area');
      const periodField = document.getElementById('notice-period');
      areaField.querySelectorAll('[data-legacy-area="true"]').forEach((option) => option.remove());
      document.getElementById('compose-form').reset();
      editingNoticeId = null;
      if (periodField) periodField.dataset.manual = 'false';
      document.getElementById('compose-title').textContent = 'Crear aviso académico';
      document.getElementById('compose-submit').textContent = 'Publicar y notificar';
      document.getElementById('notice-module').value = '';
      document.getElementById('notice-area').value = '';
      document.getElementById('notice-owner').value = '';
      applyCareerHead();
      document.getElementById('notice-date').value = localDateISO();
      updateNoticePeriod(true);
      document.getElementById('notice-effective').value = localDateISO();
      document.getElementById('course-rows').replaceChildren(courseRow());
      document.getElementById('affected-student-rows').replaceChildren();
      updateAffectedStudentsVisibility();
    }

    function openComposeDialog(notice = null) {
      if (!isAdmin()) {
        showToast('Solo el administrador puede crear o modificar avisos académicos.');
        return;
      }

      resetComposeForm();
      if (notice) {
        editingNoticeId = notice.id;
        document.getElementById('compose-title').textContent = 'Modificar aviso académico';
        document.getElementById('compose-submit').textContent = 'Guardar cambios y notificar';
        document.getElementById('notice-action').value = notice.action;
        document.getElementById('notice-title').value = notice.title;
        document.getElementById('notice-period').value = notice.period || getAcademicPeriod(notice.date);
        document.getElementById('notice-module').value = notice.module;
        document.getElementById('notice-date').value = notice.date;
        const areaField = document.getElementById('notice-area');
        if (notice.area && !Array.from(areaField.options).some((option) => option.value === notice.area)) {
          const legacyArea = document.createElement('option');
          legacyArea.value = notice.area;
          legacyArea.textContent = `${notice.area} (aviso anterior)`;
          legacyArea.dataset.legacyArea = 'true';
          areaField.appendChild(legacyArea);
        }
        areaField.value = notice.area;
        document.getElementById('notice-owner').value = notice.owner;
        applyCareerHead(true);
        document.getElementById('notice-effective').value = notice.effective || '';
        document.getElementById('course-rows').replaceChildren(...(notice.courses || []).map(courseRow));
        document.getElementById('affected-student-rows').replaceChildren(
          ...(notice.affectedStudents || []).map(affectedStudentRow)
        );
        updateAffectedStudentsVisibility();
      }

      document.getElementById('compose-dialog').showModal();
    }

    function applyRolePermissionsUI() {
      const adminAllowed = isAdmin();
      document.querySelectorAll('.admin-only').forEach((item) => item.classList.toggle('hidden', !adminAllowed));
      document.getElementById('hero-create').classList.toggle('hidden', !adminAllowed);
    }
    function startRealtimeNoticesListener() {
      if (!db) return;
      const noticesRef = collection(db, 'artifacts', appId, 'public', 'data', 'avisos_academicos');

      onSnapshot(
        query(noticesRef, limit(100)),
        { includeMetadataChanges: true },
        (snapshot) => {
          setNoticesConnectionState(snapshot.metadata.fromCache ? 'connecting' : 'connected');
          const prevIds = new Set(notices.map((n) => n.id));
          const loaded = [];

          snapshot.forEach((docSnap) => {
            const d = normalizeLegacyData(docSnap.data());
            loaded.push({
              id: docSnap.id,
              action: d.action || 'Apertura',
              title: String(d.title || '').trim(),
              date: d.date || localDateISO(),
              effective: d.effective || d.date || localDateISO(),
              period: String(d.period || '').trim(),
              module: String(d.module || '').trim(),
              area: String(d.area || '').trim(),
              owner: String(d.owner || '').trim(),
              audience: d.audience || 'Asesores y Asesores Especiales',
              courses: Array.isArray(d.courses) ? d.courses : [],
              affectedStudents: Array.isArray(d.affectedStudents) ? d.affectedStudents : [],
              createdAtMillis: Number(d.createdAtMillis) || 0,
              updatedAtMillis: Number(d.updatedAtMillis) || 0,
              createdByUid: d.createdByUid || '',
              createdByName: d.createdByName || 'Administrador'
            });
          });

          if (initialSnapshotDone && !isAdmin()) {
            snapshot.docChanges().forEach((change) => {
              if (change.type === 'added' && !prevIds.has(change.doc.id)) {
                const item = loaded.find((n) => n.id === change.doc.id);
                if (item) showNoticeToast(item, 'Nuevo aviso acad\u00e9mico');
              } else if (change.type === 'modified') {
                const item = loaded.find((n) => n.id === change.doc.id);
                if (item) showNoticeToast(item, 'Aviso acad\u00e9mico modificado');
              }
            });
          }

          notices = loaded;
          initialSnapshotDone = true;
          renderFeed();
          renderReport();
        },
        (error) => {
          console.error('Error sincronizando avisos académicos:', error);
          const permissionDenied = error?.code === 'permission-denied';
          setNoticesConnectionState(permissionDenied ? 'denied' : 'offline');
          showToast(permissionDenied
            ? 'Sin permiso para leer avisos en Firestore. Revise las reglas de seguridad.'
            : 'No se pudieron cargar los avisos (' + (error?.code || 'error') + ').');
        }
      );
    }

    async function initFirebaseSession() {
      const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
      auth = getAuth(app);
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });

      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          window.location.href = '../index.html';
          return;
        }

        const email = String(user.email || '').trim().toLowerCase();
        let profile = {};
        try {
          const snap = await getDoc(doc(db, 'usuarios', user.uid));
          if (snap.exists()) profile = snap.data();
        } catch (err) {
          console.error('Error leyendo perfil:', err);
        }

        const isAdminUser = email === INITIAL_ADMIN_EMAIL || profile.rol === 'Administrador';
        const userName = String(profile.nombre || (isAdminUser ? 'Oscar Vargas' : email)).trim();
        const roleLabel = (isAdminUser ? 'Administrador' : profile.rol || 'Asesor') + ' SAE';
        const initials = userName.split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'US';
        document.getElementById('header-user-name').textContent = userName;
        document.getElementById('header-user-role').textContent = roleLabel;
        document.getElementById('header-user-initials').textContent = initials;
        const sbName = document.getElementById('sidebar-user-name');
        const sbRole = document.getElementById('sidebar-user-role');
        const sbInit = document.getElementById('sidebar-user-initials');
        if (sbName) sbName.textContent = userName;
        if (sbRole) sbRole.textContent = roleLabel;
        if (sbInit) sbInit.textContent = initials;

        currentUserProfile = {
          uid: user.uid,
          email,
          name: String(profile.nombre || (isAdminUser ? 'Oscar Vargas' : email)).trim(),
          role: isAdminUser ? 'Administrador' : (profile.rol === 'Asesor Especial' ? 'Asesor Especial' : 'Asesor')
        };
        applyRolePermissionsUI();
        setNoticesConnectionState('connecting');
        startRealtimeNoticesListener();
      });
    }

    const menuToggle = document.getElementById('header-menu-toggle');
    const headerMenu = document.getElementById('header-menu');
    const sideMenu = document.getElementById('sae-side-menu');
    const sideBackdrop = document.getElementById('sae-sidebar-backdrop');
    const sideClose = document.getElementById('sidebar-menu-close');

    function setSideDrawerOpen(open) {
      if (sideMenu) {
        sideMenu.classList.toggle('is-open', open);
        sideMenu.setAttribute('aria-hidden', String(!open));
      }
      if (sideBackdrop) {
        sideBackdrop.classList.toggle('is-visible', open);
        sideBackdrop.setAttribute('aria-hidden', String(!open));
      }
      document.body.classList.toggle('sae-sidebar-open', open);
      if (menuToggle) menuToggle.setAttribute('aria-expanded', String(open));
    }

    menuToggle?.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = !sideMenu?.classList.contains('is-open');
      setSideDrawerOpen(willOpen);
      headerMenu?.classList.add('hidden');
    });

    sideClose?.addEventListener('click', () => setSideDrawerOpen(false));
    sideBackdrop?.addEventListener('click', () => setSideDrawerOpen(false));

    document.addEventListener('click', (event) => {
      if (headerMenu && !headerMenu.contains(event.target) && !menuToggle?.contains(event.target)) {
        headerMenu.classList.add('hidden');
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        headerMenu?.classList.add('hidden');
        setSideDrawerOpen(false);
      }
    });

    document.getElementById('header-logout').addEventListener('click', async () => {
      try {
        await signOut(auth);
        window.location.href = '../index.html';
      } catch (error) {
        console.error('No se pudo cerrar la sesión:', error);
        showToast('No se pudo cerrar la sesión. Inténtelo nuevamente.');
      }
    });
    document.querySelectorAll('[data-view]').forEach((button) => {
      button.addEventListener('click', () => setView(button.dataset.view));
    });
    document.getElementById('search-notices').addEventListener('input', renderFeed);
    document.getElementById('filter-action').addEventListener('change', renderFeed);
    document.getElementById('report-action').addEventListener('change', renderReport);
    document.getElementById('report-from').addEventListener('change', renderReport);
    document.getElementById('report-to').addEventListener('change', renderReport);
    document.getElementById('notice-action').addEventListener('change', updateAffectedStudentsVisibility);
    document.getElementById('notice-area').addEventListener('change', () => applyCareerHead());
    document.getElementById('notice-date').addEventListener('change', () => updateNoticePeriod(false));
    document.getElementById('notice-period')?.addEventListener('input', (event) => {
      event.currentTarget.dataset.manual = 'true';
    });

    document.getElementById('notice-feed').addEventListener('click', async (event) => {
      const detailBtn = event.target.closest('[data-detail]');
      if (detailBtn) {
        openDetails(detailBtn.dataset.detail);
        return;
      }

      const editBtn = event.target.closest('[data-edit]');
      if (editBtn) {
        const notice = notices.find((item) => item.id === editBtn.dataset.edit);
        if (notice) openComposeDialog(notice);
        return;
      }

      const deleteBtn = event.target.closest('[data-delete]');
      if (deleteBtn && isAdmin() && db) {
        const id = deleteBtn.dataset.delete;
        const notice = notices.find((item) => item.id === id);
        const confirmed = await confirmNoticeDeletion(notice);
        if (!confirmed) return;
        try {
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'avisos_academicos', id));
          showToast('Aviso académico eliminado.');
        } catch (err) {
          console.error('Error eliminando aviso:', err);
          showToast('No se pudo eliminar el aviso.');
        }
      }
    });

    document.querySelectorAll('[data-close]').forEach((button) => {
      button.addEventListener('click', () => document.getElementById(button.dataset.close).close());
    });

    document.getElementById('new-notice').addEventListener('click', () => openComposeDialog());
    document.getElementById('hero-create').addEventListener('click', () => openComposeDialog());

    document.getElementById('edit-notice-button').addEventListener('click', (event) => {
      const notice = notices.find((item) => item.id === event.currentTarget.dataset.noticeId);
      if (!notice) {
        showToast('No se encontró el aviso que desea editar.');
        return;
      }
      document.getElementById('detail-dialog').close();
      openComposeDialog(notice);
    });

    document.getElementById('add-course').addEventListener('click', () => {
      document.getElementById('course-rows').appendChild(courseRow());
      updateAffectedCourseOptions();
    });

    document.getElementById('course-rows').addEventListener('click', (event) => {
      if (event.target.closest('.remove-row')) {
        const rows = document.querySelectorAll('.course-row');
        if (rows.length === 1) {
          showToast('El aviso debe incluir al menos una materia o grupo.');
          return;
        }
        event.target.closest('.course-row').remove();
        updateAffectedCourseOptions();
      }
    });
    document.getElementById('course-rows').addEventListener('input', (event) => {
      const row = event.target.closest('.course-row');
      if (event.target.matches('[data-field="code"]')) {
        event.target.value = event.target.value.replace(/\D/g, '').slice(0, 5);
        applySubjectAutocompleteToRow(row);
      }
      updateAffectedCourseOptions();
    });
    document.getElementById('course-rows').addEventListener('change', (event) => {
      if (event.target.matches('[data-field="turn"]')) updateCourseSchedule(event.target.closest('.course-row'));
      updateAffectedCourseOptions();
    });

    document.getElementById('add-affected-student').addEventListener('click', () => {
      document.getElementById('affected-student-rows').appendChild(affectedStudentRow());
      updateAffectedCourseOptions();
      updateStudentDestinationRequirement();
    });

    document.getElementById('affected-student-rows').addEventListener('input', (event) => {
      if (event.target.matches('[data-student-field="registration"]')) {
        event.target.value = normalizeAffectedStudentCode(event.target.value);
      }
    });

    document.getElementById('affected-student-rows').addEventListener('change', (event) => {
      if (event.target.matches('[data-student-field="contactStatus"]')) {
        updateStudentContactFields(event.target.closest('.student-row'));
      } else if (event.target.matches('[data-student-field="affectedCourseId"]')) {
        event.target.closest('.student-row').dataset.affectedCourseId = event.target.value;
      }
    });

    document.getElementById('affected-student-rows').addEventListener('click', (event) => {
      if (event.target.closest('.remove-student-row')) {
        event.target.closest('.student-row').remove();
      }
    });

    document.getElementById('compose-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!isAdmin() || !db) return;

      const rows = Array.from(document.querySelectorAll('.course-row')).map((row) => {
        const value = (name) => row.querySelector(`[data-field="${name}"]`).value.trim();
        return {
          id: row.dataset.courseId,
          code: value('code'),
          sigla: value('sigla'),
          group: value('group'),
          turn: value('turn') === '__legacy__' ? '' : value('turn'),
          subject: value('subject'),
          schedule: value('schedule'),
          room: value('room'),
          enrolled: value('enrolled') || '0',
          action: document.getElementById('notice-action').value,
          observations: value('observations')
        };
      });

      const action = document.getElementById('notice-action').value;
      const actionNoun = { Apertura: 'Apertura', Cierre: 'Cierre', Unificación: 'Unificación', Reactivación: 'Reactivación' }[action];
      const affectedStudents = ['Cierre', 'Unificación'].includes(action)
        ? Array.from(document.querySelectorAll('.student-row')).map((row) => {
            const value = (name) => row.querySelector(`[data-student-field="${name}"]`).value.trim();
            return {
              affectedCourseId: row.querySelector('[data-student-field="affectedCourseId"]').value,
              registration: value('registration'),
              fullName: value('fullName'),
              phone: value('phone'),
              contactStatus: value('contactStatus'),
              destination: value('destination')
            };
          })
        : [];

      const studentCourseRegistrations = affectedStudents.map((student) =>
        `${student.affectedCourseId}:${student.registration.toLocaleUpperCase()}`
      );
      if (new Set(studentCourseRegistrations).size !== studentCourseRegistrations.length) {
        showToast('No repita el registro del mismo estudiante dentro de la misma materia o grupo.');
        return;
      }

      const now = Date.now();
      const isEditing = Boolean(editingNoticeId);
      const existing = isEditing ? notices.find((item) => item.id === editingNoticeId) : null;
      const targetId = isEditing ? editingNoticeId : `aviso-${now}`;

      const payload = {
        action,
        title: document.getElementById('notice-title').value.trim() || `${actionNoun} de materias y grupos`,
        date: document.getElementById('notice-date').value,
        effective: document.getElementById('notice-effective').value || document.getElementById('notice-date').value,
        period: document.getElementById('notice-period').value.trim(),
        module: document.getElementById('notice-module').value,
        area: document.getElementById('notice-area').value.trim(),
        owner: document.getElementById('notice-owner').value.trim(),
        audience: 'Asesores y Asesores Especiales',
        courses: rows,
        affectedStudents,
        createdAtMillis: existing?.createdAtMillis || now,
        updatedAtMillis: now,
        createdByUid: existing?.createdByUid || currentUserProfile.uid,
        createdByName: existing?.createdByName || currentUserProfile.name,
        updatedAtServer: serverTimestamp()
      };

      const submitBtn = document.getElementById('compose-submit');
      submitBtn.disabled = true;

      try {
        await setDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'avisos_academicos', targetId),
          payload
        );
        document.getElementById('compose-dialog').close();
        resetComposeForm();
        setView('feed');
        showToast(
          isEditing
            ? 'Aviso académico modificado y sincronizado en tiempo real con los asesores.'
            : 'Aviso académico publicado y enviado en tiempo real a todos los asesores.'
        );
      } catch (err) {
        console.error('Error guardando aviso académico:', err);
        showToast(`No se pudo guardar el aviso (${err?.code || 'error'}).`);
      } finally {
        submitBtn.disabled = false;
      }
    });

    function downloadCsv(filename, rows) {
      const csv = rows.map((row) => row.map((field) => `"${String(field ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    document.getElementById('export-report').addEventListener('click', () => {
      const filtered = getFilteredNotices();
      const rows = [['Fecha', 'Acción', 'Aviso', 'Periodo', 'Módulo', 'Área', 'Responsable', 'Código', 'Sigla', 'Grupo', 'Turno', 'Materia', 'Horario', 'Aula', 'Inscritos', 'Observaciones']];
      filtered.forEach((notice) => (notice.courses || []).forEach((course) => {
        rows.push([
          notice.date, notice.action, notice.title, notice.period, notice.module, notice.area,
          notice.owner, course.code, course.sigla, course.group, course.turn, course.subject, course.schedule,
          course.room, course.enrolled, course.observations
        ]);
      }));
      downloadCsv('reporte-avisos-academicos.csv', rows);
    });

    document.getElementById('export-students-report').addEventListener('click', () => {
      const students = getFilteredNotices()
        .filter((notice) => ['Cierre', 'Unificación'].includes(notice.action))
        .flatMap((notice) => (notice.affectedStudents || []).map((student) => ({ notice, student })));
      const rows = [['Fecha', 'Acción', 'Aviso', 'Materia o grupo afectado', 'Registro', 'Nombre completo', 'Teléfono', 'Seguimiento de contacto', 'Materia o grupo de incorporación', 'Periodo', 'Módulo', 'Área', 'Responsable']];
      students.forEach(({ notice, student }) => rows.push([
        notice.date, notice.action, notice.title, getAffectedCourseLabel(notice, student),
        student.registration, student.fullName, student.phone, student.contactStatus,
        student.destination, notice.period, notice.module, notice.area, notice.owner
      ]));
      downloadCsv('reporte-estudiantes-afectados.csv', rows);
    });

    const today = localDateISO();
    document.getElementById('notice-date').value = today;
    document.getElementById('notice-effective').value = today;
    document.getElementById('course-rows').appendChild(courseRow());
    initFirebaseSession();
