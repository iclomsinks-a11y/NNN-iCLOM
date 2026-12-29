import type { StaticImageData } from 'next/image';
import iclomPuertaAbierta from '@/assets/dossier/iclom_puerta_abierta.jpg';
import iclomCorteMotorPuerta from '@/assets/dossier/iclom_corte_motor_puerta.png';
import iclomIslaCerrado from '@/assets/dossier/iclom_isla_cerrado.jpg';
import type { EngineeringSubsection, LangCode } from '@/types/database';

export type EngineeringFamilyId =
  | 'all'
  | 'kitchen_core'
  | 'modules_stone'
  | 'spaces_mobility'
  | 'bath_line';

export interface LocalizedText {
  es: string;
  en: string;
  zh: string;
}

export interface EngineeringSpecRow {
  label: LocalizedText;
  value: LocalizedText;
}

export interface ProductLegalScope {
  ipHeadline: LocalizedText;
  ipItems: LocalizedText[];
  agreementsHeadline: LocalizedText;
  agreementsItems: LocalizedText[];
}

export interface EngineeringSectionMeta {
  id: EngineeringSubsection;
  code: string;
  family: Exclude<EngineeringFamilyId, 'all'>;
  name: string;
  shortLabel: string;
  categoryLabel: LocalizedText;
  stageLabel: LocalizedText;
  summary: LocalizedText;
  specs: EngineeringSpecRow[];
  deliverables: LocalizedText[];
  legalScope?: ProductLegalScope;
  upgradeNote?: LocalizedText;
  image?: StaticImageData;
  imageAlt?: LocalizedText;
  imageCaption?: LocalizedText;
  supportsTitanium3DDemo?: boolean;
}

export const ENGINEERING_FAMILIES: Array<{
  id: EngineeringFamilyId;
  label: LocalizedText;
}> = [
  {
    id: 'all',
    label: { es: 'Todas las líneas', en: 'All product lines', zh: '全部产品线' },
  },
  {
    id: 'kitchen_core',
    label: { es: 'Núcleo Kitchen', en: 'Kitchen Core', zh: '核心厨房系统' },
  },
  {
    id: 'modules_stone',
    label: { es: 'Periféricos y Piedra', en: 'Modules & Stone', zh: '外设与石材' },
  },
  {
    id: 'spaces_mobility',
    label: { es: 'Espacios y Movilidad', en: 'Spaces & Mobility', zh: '整体空间与移动场景' },
  },
  {
    id: 'bath_line',
    label: { es: 'Línea Bath', en: 'Bath Line', zh: '卫浴系列' },
  },
];

export const ENGINEERING_SECTIONS: EngineeringSectionMeta[] = [
  {
    id: 'v1_0',
    code: '01',
    family: 'kitchen_core',
    name: 'iCLOM Kitchen V1.0',
    shortLabel: 'V1.0',
    categoryLabel: {
      es: 'Núcleo Base · Cocina',
      en: 'Core Unit · Kitchen',
      zh: '厨房核心基础版',
    },
    stageLabel: {
      es: 'Arquitectura base · Escalable a V2.0',
      en: 'Base architecture · Upgradeable to V2.0',
      zh: '基础架构 · 可无缝升级至 V2.0',
    },
    summary: {
      es: 'Unidad base iCLOM de fregadero enrasado ocultable mecanizada en CNC. Incorpora de serie luz desinfectante UVC con cristal de cuarzo dentro del cuerpo y está diseñada para actualizarse a V2.0 sin sustituir la unidad ni la encimera.',
      en: 'CNC-machined flush concealed sink base unit. Integrates standard quartz-crystal UVC disinfecting light inside the body and is engineered to upgrade to V2.0 without replacing the unit or countertop.',
      zh: 'CNC 精密加工的齐平隐藏式水槽基础单元。机身标配石英玻璃 UVC 紫外线杀菌灯，并可在不更换主机和台面的情况下直接升级至 V2.0。',
    },
    specs: [
      {
        label: { es: 'Material estructural', en: 'Structural material', zh: '结构材料' },
        value: {
          es: 'Acero inoxidable AISI 304 / 316 mecanizado CNC',
          en: 'CNC-machined AISI 304 / 316 stainless steel',
          zh: 'AISI 304 / 316 不锈钢 CNC 加工',
        },
      },
      {
        label: { es: 'Criterio de fabricación', en: 'Manufacturing rule', zh: '制造规范' },
        value: {
          es: 'CNC sin moldes en piezas visibles · Moldes solo en piezas no visibles',
          en: 'CNC only on visible parts · Molds allowed only on non-visible parts',
          zh: '可见部件全 CNC 无模具 · 模具仅限不可见结构件',
        },
      },
      {
        label: { es: 'Cinemática y tolerancias', en: 'Kinematics & tolerances', zh: '运动机构与公差' },
        value: {
          es: 'Retranqueo 2–3 mm · Redondeo R31/R32 · Eje hueco GT2 + encoder AS5600',
          en: '2–3 mm recess · R31/R32 fillet · Hollow shaft GT2 + AS5600 encoder',
          zh: '2–3 mm 下沉台阶 · R31/R32 圆角 · 空心轴 GT2 + AS5600 编码器',
        },
      },
      {
        label: { es: 'Desinfección integrada', en: 'Integrated sanitization', zh: '集成杀菌系统' },
        value: {
          es: 'Luz UVC de serie en cuerpo iCLOM con cristal de cuarzo obligatorio',
          en: 'Standard built-in UVC light with mandatory quartz crystal window',
          zh: '机身标配 UVC 杀菌灯（强制使用石英玻璃透光窗）',
        },
      },
    ],
    deliverables: [
      {
        es: 'Planos 2D con cotas críticas de retranqueo, radios R31/R32 y ensamblaje de puerta',
        en: '2D drawings with critical recess tolerances, R31/R32 radii, and door assembly',
        zh: '包含关键下沉台阶公差、R31/R32 圆角及门体装配的 2D 图纸',
      },
      {
        es: 'Modelos CAD 3D (.STEP / .SLDASM) de chasis, mecanismo de apertura y alojamiento UVC',
        en: '3D CAD models (.STEP / .SLDASM) for chassis, opening kinematics, and UVC housing',
        zh: '机箱、开合机构与 UVC 舱体 3D CAD 模型 (.STEP / .SLDASM)',
      },
      {
        es: 'Especificación de preinstalación modular para ampliación futura a V2.0 a la carta',
        en: 'Modular pre-installation spec enabling on-demand upgrade to V2.0',
        zh: '支持按需扩展升级至 V2.0 的模块化预留接口规范',
      },
    ],
    upgradeNote: {
      es: 'Modularidad V1.0 → V2.0: el cliente puede configurar solo luz UVC sin ósmosis ni bomba de gel, y añadir periféricos o motorización V2.0 posteriormente conservando la misma unidad.',
      en: 'V1.0 → V2.0 modularity: customers can configure UVC-only without osmosis or gel pump and add peripherals or V2.0 motorization later on the same unit.',
      zh: 'V1.0 → V2.0 模块化演进：客户可仅选配标配 UVC 而不含净水或洗洁精泵，后续可在同一台主机上按需加装 V2.0 电动与外设模块。',
    },
    image: iclomPuertaAbierta,
    imageAlt: {
      es: 'Unidad iCLOM Kitchen con puerta abierta mostrando superficie de trabajo y grifería integrada',
      en: 'Open iCLOM Kitchen unit showing integrated faucet and concealed work surface',
      zh: 'iCLOM Kitchen 门体开启状态实拍，展示集成水路与隐藏式台面',
    },
    imageCaption: {
      es: 'Arquitectura base iCLOM Kitchen: apertura abatible enrasada, luz UVC integrada de serie y plataforma preparada para evolución modular.',
      en: 'iCLOM Kitchen base architecture: flush folding lid, standard built-in UVC light, and modular upgrade platform.',
      zh: 'iCLOM Kitchen 基础架构：齐平翻转门体、标配 UVC 杀菌模块及模块化升级平台。',
    },
    supportsTitanium3DDemo: true,
  },
  {
    id: 'v2_0',
    code: '02',
    family: 'kitchen_core',
    name: 'iCLOM Kitchen V2.0',
    shortLabel: 'V2.0',
    categoryLabel: {
      es: 'Motorización · Full Touch',
      en: 'Motorized · Full Touch',
      zh: '电动版 · 全触控',
    },
    stageLabel: {
      es: 'Evolución motorizada · Escalable a la carta',
      en: 'Motorized evolution · Modular configuration',
      zh: '电动演进版 · 按需模块配置',
    },
    summary: {
      es: 'Segunda generación con motorización lineal integrada en el interior de la puerta, cableado oculto de baja tensión (24 V), toberas dedicadas para agua, UVC y gel, variante Full Touch sin manillas y conectividad preparada para App.',
      en: 'Second generation featuring a door-integrated linear actuator, concealed 24 V wiring, dedicated water/UVC/gel nozzles, handleless Full Touch variant, and App-ready connectivity.',
      zh: '第二代产品，门体内部集成线性电机与 24 V 隐藏走线，配备独立出水、UVC 与洗洁精喷嘴，提供无把手 Full Touch 全触控版本并预留蓝牙/Wi-Fi 连接。',
    },
    specs: [
      {
        label: { es: 'Accionamiento puerta', en: 'Door actuation', zh: '门体驱动' },
        value: {
          es: 'Motor lineal con eje helicoidal integrado en puerta · 24 V DC',
          en: 'Door-integrated linear helical-shaft actuator · 24 V DC',
          zh: '门体内置螺旋轴线性电机 · 24 V 安全低压',
        },
      },
      {
        label: { es: 'Interfaz Full Touch', en: 'Full Touch interface', zh: 'Full Touch 交互' },
        value: {
          es: 'Deslizadores capacitivos de caudal y temperatura sin manillas',
          en: 'Handleless capacitive flow and temperature sliders',
          zh: '无把手电容式水流与温度滑动控制条',
        },
      },
      {
        label: { es: 'Equipamiento modular', en: 'Modular setup', zh: '模块配置' },
        value: {
          es: 'UVC de serie (cuarzo) · Ósmosis, gel y Pick Tea opcionales',
          en: 'Built-in quartz UVC · Optional osmosis, gel, and Pick Tea',
          zh: '标配石英 UVC · 净水、洗洁精泵与 Pick Tea 按需选配',
        },
      },
      {
        label: { es: 'Electrónica y control', en: 'Electronics & control', zh: '电控与互联' },
        value: {
          es: 'Estanqueidad en puerta + preparación Bluetooth / Wi-Fi y App',
          en: 'Sealed door electronics + Bluetooth / Wi-Fi & App readiness',
          zh: '门体防水密封电控 + 蓝牙 / Wi-Fi 与 App 预留架构',
        },
      },
    ],
    deliverables: [
      {
        es: 'Sección técnica de puerta motorizada: actuador helicoidal, soportes CNC y guiado de mazo 24 V',
        en: 'Motorized door cutaway: helical actuator, CNC brackets, and 24 V harness routing',
        zh: '电动门体剖面设计：螺旋执行器、CNC 支架及 24 V 线束走线',
      },
      {
        es: 'Esquemas eléctricos y de placas capacitivas para la variante Full Touch',
        en: 'Electrical schematics and capacitive board specs for Full Touch variant',
        zh: 'Full Touch 全触控版本电路原理图与电容触控板规范',
      },
      {
        es: 'Kit de retrofit documentado para actualizar unidades V1.0 existentes a V2.0',
        en: 'Documented retrofit kit to upgrade existing V1.0 units to V2.0',
        zh: '面向已安装 V1.0 机型的 V2.0 原位升级套件图纸',
      },
    ],
    image: iclomCorteMotorPuerta,
    imageAlt: {
      es: 'Corte técnico de puerta iCLOM V2.0 mostrando motor lineal interno, cableado, toberas de agua, luz UVC y gel',
      en: 'Technical cutaway of iCLOM V2.0 door showing internal linear motor, wiring, water nozzles, UVC light, and gel channel',
      zh: 'iCLOM V2.0 门体技术剖面图，展示内置电机、线束、水路喷嘴、UVC 杀菌灯与洗洁精通道',
    },
    imageCaption: {
      es: 'Corte técnico V2.0: motor lineal helicoidal encapsulado dentro de la hoja, canalización interna y salidas integradas de agua, UVC y gel.',
      en: 'V2.0 technical cutaway: encapsulated helical linear motor inside the door leaf with integrated water, UVC, and gel channels.',
      zh: 'V2.0 技术剖面：门叶内置螺旋线性电机、隐藏布线以及集成水路、UVC 与洗洁精出口。',
    },
    supportsTitanium3DDemo: true,
  },
  {
    id: 'titanium_series',
    code: '03',
    family: 'kitchen_core',
    name: 'iCLOM Titanium Series',
    shortLabel: 'Titanium',
    categoryLabel: {
      es: 'Ultra-Lujo · Titanio Grado 5',
      en: 'Ultra-Luxury · Grade 5 Titanium',
      zh: '旗舰超奢 · 五级钛合金',
    },
    stageLabel: {
      es: 'Gama insignia · Mecanizado CNC integral',
      en: 'Flagship tier · Full CNC machining',
      zh: '旗舰规格 · 全 CNC 精密加工',
    },
    summary: {
      es: 'Edición de máxima ingeniería fabricada en Titanio Grado 5 (Ti-6Al-4V) con acabados PVD de alta dureza. Máxima resistencia mecánica, ligereza y durabilidad anticorrosiva para proyectos arquitectónicos de ultra-lujo.',
      en: 'Flagship engineering edition machined from Grade 5 Titanium (Ti-6Al-4V) with high-hardness PVD finishes. Built for ultra-luxury architectural installations requiring extreme corrosion resistance.',
      zh: '采用五级钛合金（Ti-6Al-4V）CNC 加工并搭配高硬度 PVD 表面处理的旗舰工程系列，面向极致耐腐蚀与超奢建筑项目。',
    },
    specs: [
      {
        label: { es: 'Aleación principal', en: 'Primary alloy', zh: '核心合金' },
        value: {
          es: 'Titanio Grado 5 (Ti-6Al-4V) en cuerpo, puerta y herrajes visibles',
          en: 'Grade 5 Titanium (Ti-6Al-4V) on body, door, and visible hardware',
          zh: '机身、门体及可见五金均采用五级钛合金 (Ti-6Al-4V)',
        },
      },
      {
        label: { es: 'Tratamiento superficial', en: 'Surface finish', zh: '表面处理' },
        value: {
          es: 'Recubrimiento PVD de alta dureza y cepillado direccional controlado',
          en: 'High-hardness PVD coating with controlled directional brushing',
          zh: '高硬度 PVD 镀膜与精密定向拉丝工艺',
        },
      },
      {
        label: { es: 'Tolerancias y metrología', en: 'Tolerances & metrology', zh: '公差与计量' },
        value: {
          es: 'Verificación CMM de planitud enrasada y holguras perimetrales',
          en: 'CMM verification of flush flatness and perimeter clearances',
          zh: '三坐标测量机 (CMM) 验证齐平度与周边缝隙公差',
        },
      },
      {
        label: { es: 'Compatibilidad', en: 'Compatibility', zh: '生态兼容' },
        value: {
          es: 'Full Touch, V2.0 motorizada, Peripherals, Pick Tea y Stone',
          en: 'Full Touch, motorized V2.0, Peripherals, Pick Tea, and Stone',
          zh: '全面兼容 Full Touch、V2.0 电动、Peripherals、Pick Tea 与 Stone',
        },
      },
    ],
    deliverables: [
      {
        es: 'Ensamblajes 3D STEP/STL en solo lectura y planos de mecanizado 5 ejes para Ti-6Al-4V',
        en: 'Read-only 3D STEP/STL assemblies and 5-axis machining drawings for Ti-6Al-4V',
        zh: '只读 3D STEP/STL 装配体及 Ti-6Al-4V 五轴加工图纸',
      },
      {
        es: 'Especificación de acabados PVD, dureza superficial y protocolo de control de calidad',
        en: 'PVD finish specifications, surface hardness criteria, and QA inspection protocol',
        zh: 'PVD 镀层色标、表面硬度及出厂质检规范',
      },
    ],
    supportsTitanium3DDemo: true,
  },
  {
    id: 'peripherals',
    code: '04',
    family: 'modules_stone',
    name: 'iCLOM Peripherals',
    shortLabel: 'Peripherals',
    categoryLabel: {
      es: 'Módulos Externos · Bajo Encimera',
      en: 'External Modules · Under-Counter',
      zh: '台下外设扩展模块',
    },
    stageLabel: {
      es: 'Ecosistema auxiliar · Plug & Play',
      en: 'Auxiliary ecosystem · Plug & Play',
      zh: '外设生态 · 即插即用接口',
    },
    summary: {
      es: 'Conjunto de módulos externos bajo encimera acoplables al núcleo iCLOM según configuración elegida: equipo de ósmosis externo pre-equipado de serie con salidas eléctrica e hidráulica dedicadas, y depósito de gel lavavajillas con bomba de circulación bajo demanda.',
      en: 'Under-counter external modules tailored to customer configuration: external osmosis system factory-equipped with dedicated electrical and hydraulic outputs, plus external dish-gel reservoir with on-demand circulation pump.',
      zh: '台下外设扩展体系，按需对接 iCLOM 主机：标配独立电气与水路扩展接口的外置反渗透净水系统，以及带按需循环泵的外置洗洁精储液模块。',
    },
    specs: [
      {
        label: { es: 'Ósmosis externa', en: 'External osmosis unit', zh: '外置反渗透系统' },
        value: {
          es: 'Salidas eléctrica e hidráulica dedicadas de serie para expansión modular',
          en: 'Factory-integrated electrical & hydraulic ports for modular expansion',
          zh: '出厂预留专用电气与水路输出口，便于模块化扩展',
        },
      },
      {
        label: { es: 'Sistema de gel', en: 'Dish-gel system', zh: '洗洁精供给系统' },
        value: {
          es: 'Depósito externo recargable + bomba de impulsión bajo demanda',
          en: 'Refillable external reservoir + on-demand dosing circulation pump',
          zh: '外置可补充储液罐 + 按需定量输送循环泵',
        },
      },
      {
        label: { es: 'Delimitación UVC', en: 'UVC boundary', zh: 'UVC 模块界定' },
        value: {
          es: 'La luz UVC (cristal de cuarzo) NO es periférico: va integrada en V1.0 y V2.0',
          en: 'Quartz UVC light is excluded here: built directly into V1.0 & V2.0 cores',
          zh: '石英 UVC 杀菌灯不属于外设，已原生集成于 V1.0 与 V2.0 主机内',
        },
      },
      {
        label: { es: 'Conexiones rápidas', en: 'Quick-connect fittings', zh: '快接接口' },
        value: {
          es: 'Racores alimentarios normalizados y arnés de señalización 24 V',
          en: 'Food-grade quick-connect fittings and 24 V control harness',
          zh: '食品级快接接头与 24 V 信号控制线束',
        },
      },
    ],
    deliverables: [
      {
        es: 'Esquemas hidráulicos y eléctricos de las salidas de expansión del módulo de ósmosis',
        en: 'Hydraulic and electrical interface schematics for osmosis expansion outputs',
        zh: '外置净水机电气与水路扩展接口图纸',
      },
      {
        es: 'Planos de envolvente bajo encimera, soportes de servicio y dosificación de bomba de gel',
        en: 'Under-counter envelope drawings, service brackets, and gel pump dosing specs',
        zh: '台下安装空间包络图、维护支架及洗洁精泵定量参数',
      },
    ],
  },
  {
    id: 'pick_tea',
    code: '05',
    family: 'modules_stone',
    name: 'iCLOM Pick Tea',
    shortLabel: 'Pick Tea',
    categoryLabel: {
      es: 'Extra Enchufable · Agua Caliente 85–95 °C',
      en: 'Plug-In Extra · Instant Hot Water 85–95 °C',
      zh: '即插扩展 · 85–95 °C 即热泡茶模块',
    },
    stageLabel: {
      es: 'Acoplado a ósmosis externa · 24 V en puerta',
      en: 'Coupled to external osmosis · 24 V door safety',
      zh: '直连外置净水接口 · 门体保持 24 V 低压',
    },
    summary: {
      es: 'Módulo extra enchufable de agua caliente instantánea para té e infusiones (85–95 °C). Se conecta directamente a las salidas eléctrica e hidráulica del equipo de ósmosis externo manteniendo la hoja de la puerta en baja tensión segura de 24 V.',
      en: 'Plug-in instant hot water module for tea and infusions (85–95 °C). Connects directly to the external osmosis electrical and hydraulic ports while keeping the moving door at safe 24 V low voltage.',
      zh: '即插式 85–95 °C 泡茶与冲饮即热模块，直接接入外置净水机的电气与水路输出口，同时严格保持活动门体 24 V 安全低压。',
    },
    specs: [
      {
        label: { es: 'Bloque térmico', en: 'Heating block', zh: '加热核心' },
        value: {
          es: 'Calentador instantáneo thick-film 220 V en acero 316 bajo encimera',
          en: 'Under-counter 220 V thick-film heater in 316 stainless steel',
          zh: '台下 220 V 316 不锈钢厚膜即热模块',
        },
      },
      {
        label: { es: 'Conducción y control', en: 'Delivery & sensing', zh: '导热与温控' },
        value: {
          es: 'Conducto térmico aislado PTFE + sensor de compensación NTC en boquilla',
          en: 'Insulated PTFE thermal line + NTC nozzle temperature compensation',
          zh: '绝热 PTFE 管路 + 出水口 NTC 温度补偿传感器',
        },
      },
      {
        label: { es: 'Acoplamiento', en: 'Interface coupling', zh: '对接方式' },
        value: {
          es: 'Conexión directa plug-and-play a salidas eléctrica e hidráulica de ósmosis',
          en: 'Direct plug-and-play coupling to external osmosis power & water ports',
          zh: '直插对接外置反渗透净水器的专用水电输出口',
        },
      },
      {
        label: { es: 'Seguridad eléctrica', en: 'Electrical safety', zh: '电气安全' },
        value: {
          es: 'Puerta estrictamente a 24 V · Potencia 220 V confinada bajo encimera',
          en: 'Door strictly at 24 V · 220 V heating isolated under the countertop',
          zh: '门体严格维持 24 V 低压 · 220 V 加热单元隔离于台下',
        },
      },
    ],
    deliverables: [
      {
        es: 'Diagrama termohidráulico del bloque thick-film, purga de vapor y curva de respuesta NTC',
        en: 'Thermo-hydraulic diagram of thick-film block, steam venting, and NTC curve',
        zh: '厚膜加热块热力水路图、蒸汽防喷设计及 NTC 校准曲线',
      },
      {
        es: 'Planos de paso térmico PTFE por bisagra/eje hueco y aislamiento térmico de boquilla',
        en: 'Hollow-shaft PTFE thermal routing and nozzle thermal insulation drawings',
        zh: '空心轴 PTFE 保温管路穿线与喷嘴隔热结构图纸',
      },
    ],
  },
  {
    id: 'stone',
    code: '06',
    family: 'modules_stone',
    name: 'iCLOM Stone',
    shortLabel: 'Stone',
    categoryLabel: {
      es: 'Piedra CNC · Encimeras y Ensamblajes',
      en: 'CNC Stone · Countertops & Assemblies',
      zh: 'CNC 石材台面与专属拼接件',
    },
    stageLabel: {
      es: 'Geometrías exclusivas · Natural, exótica y técnica',
      en: 'Proprietary geometries · Natural, exotic & engineered',
      zh: '专属结构几何 · 天然石、奢石与岩板',
    },
    summary: {
      es: 'Ingeniería de piezas exclusivas en piedra mecanizadas por CNC para integración enrasada milimétrica con iCLOM. Cubre piedra natural, piedras exóticas de alto valor arquitectónico y piedra técnica/artificial de alta dureza.',
      en: 'Precision CNC stone components engineered for seamless flush integration with iCLOM. Covers natural stone, high-value exotic stones, and high-hardness engineered stone.',
      zh: '与 iCLOM 毫米级齐平契合的专属 CNC 石材工程件，涵盖天然大理石、高价值奢石及高硬度人造/烧结石材。',
    },
    specs: [
      {
        label: { es: 'Familias de material', en: 'Material families', zh: '石材类别' },
        value: {
          es: 'Piedra natural · Piedras exóticas · Piedra técnica / porcelánica de alta dureza',
          en: 'Natural stone · Exotic stones · High-hardness engineered / sintered stone',
          zh: '天然石材 · 稀缺奢石 · 高硬度人造石/岩板',
        },
      },
      {
        label: { es: 'Mecanizado crítico', en: 'Critical machining', zh: '关键加工特征' },
        value: {
          es: 'Rebajes de enrasado 2–3 mm, radios R31/R32 y anclajes ocultos',
          en: '2–3 mm flush rebates, R31/R32 corners, and concealed anchoring slots',
          zh: '2–3 mm 齐平下沉铣槽、R31/R32 圆角与隐藏锚固结构',
        },
      },
      {
        label: { es: 'Geometrías protegidas', en: 'Protected geometries', zh: '受保护拼接几何' },
        value: {
          es: 'Piezas de ensamblaje y tapas de piedra diseñadas a medida para el sistema iCLOM',
          en: 'Custom stone lid inlays and assembly pieces tailored to the iCLOM chassis',
          zh: '专配 iCLOM 机体的石材面板镶嵌件与拼接结构',
        },
      },
      {
        label: { es: 'Formatos de taller', en: 'Workshop formats', zh: '加工交付格式' },
        value: {
          es: 'Ficheros DXF / STEP verificados para centros de mecanizado CNC 5 ejes',
          en: 'Verified DXF / STEP files for 5-axis stone CNC machining centers',
          zh: '经校验的五轴石材加工中心 DXF / STEP 数控文件',
        },
      },
    ],
    deliverables: [
      {
        es: 'Plantillas de corte CNC (DXF / STEP) con espesores mínimos recomendados por familia de piedra',
        en: 'CNC cutting templates (DXF / STEP) with minimum slab thicknesses per stone type',
        zh: '按石材类别标注最小板厚与加工余量的 CNC 切割模板 (DXF / STEP)',
      },
      {
        es: 'Guía de refuerzo posterior, sellado perimetral y tolerancias para marmolistas homologados',
        en: 'Back-reinforcement, perimeter sealing, and tolerance guide for certified fabricators',
        zh: '石材背面加强、周边密封及认证加工厂验收公差指南',
      },
    ],
  },
  {
    id: 'island',
    code: '07',
    family: 'spaces_mobility',
    name: 'iCLOM Island',
    shortLabel: 'Island',
    categoryLabel: {
      es: 'Isla de Cocina · Diseño iCLOM',
      en: 'Kitchen Island · iCLOM Design',
      zh: 'iCLOM 设计中岛系统',
    },
    stageLabel: {
      es: 'Arquitectura monobloque · Integración total',
      en: 'Monolithic architecture · Full integration',
      zh: '一体化中岛建筑结构',
    },
    summary: {
      es: 'Isla de cocina de diseño propio iCLOM que integra de forma monolítica la unidad Kitchen, encimera Stone y alojamientos técnicos ocultos para periféricos, ósmosis, bomba de gel y Pick Tea con accesibilidad de servicio.',
      en: 'Signature iCLOM kitchen island monolithically integrating the Kitchen core, Stone worktop, and concealed technical bays for peripherals, osmosis, gel pump, and Pick Tea with clean service access.',
      zh: 'iCLOM 原创中岛系统，将 Kitchen 主机、Stone 石材台面及净水、洗洁精泵与 Pick Tea 台下设备仓整合为极简单体结构，并预留便捷检修通道。',
    },
    specs: [
      {
        label: { es: 'Concepto formal', en: 'Design concept', zh: '形态理念' },
        value: {
          es: 'Superficie continua 100 % despejada cuando la unidad iCLOM está cerrada',
          en: '100% uncluttered continuous monolith surface when iCLOM is closed',
          zh: '闭合状态下呈现 100% 纯净无干扰的连续石材台面',
        },
      },
      {
        label: { es: 'Bahía técnica interna', en: 'Internal service bay', zh: '内置设备仓' },
        value: {
          es: 'Distribución ventilada para agua, desagüe, 24 V/220 V, ósmosis, gel y Pick Tea',
          en: 'Ventilated layout for water, drain, 24 V/220 V, osmosis, gel, and Pick Tea',
          zh: '通风式隐藏仓布局，集成上下水、24 V/220 V、净水、洗洁精与 Pick Tea',
        },
      },
      {
        label: { es: 'Estructura y frentes', en: 'Chassis & cladding', zh: '结构与饰面' },
        value: {
          es: 'Bastidor estructural modular revestible en piedra CNC, metal cepillado o madera técnica',
          en: 'Modular structural frame clad in CNC stone, brushed metal, or engineered wood',
          zh: '模块化金属框架，可覆面 CNC 石材、拉丝金属或高端木饰面',
        },
      },
      {
        label: { es: 'Dimensiones modulables', en: 'Scalable dimensions', zh: '模块化尺寸' },
        value: {
          es: 'Configuraciones estándar y a medida para viviendas y showrooms',
          en: 'Standard and bespoke configurations for residences and showrooms',
          zh: '提供标准规格与定制尺寸，适配豪宅与展厅',
        },
      },
    ],
    deliverables: [
      {
        es: 'Planos constructivos de bastidor, registros de mantenimiento y cargas estructurales',
        en: 'Structural frame drawings, maintenance hatches, and floor-load specs',
        zh: '中岛框架施工图、检修门设计及地面承重参数',
      },
      {
        es: 'Esquema de acometidas de suelo (agua fría/caliente, desagüe y alimentación eléctrica)',
        en: 'Floor utility rough-in layout (cold/hot water, drain, and electrical feeds)',
        zh: '地面水电点位预埋图（冷热水、排水与供电回路）',
      },
    ],
    image: iclomIslaCerrado,
    imageAlt: {
      es: 'Isla de cocina iCLOM cerrada mostrando superficie continua de piedra sin elementos visibles',
      en: 'Closed iCLOM kitchen island displaying an uninterrupted continuous stone surface',
      zh: 'iCLOM 闭合状态中岛实景，呈现连续无痕石材平面',
    },
    imageCaption: {
      es: 'Isla arquitectónica iCLOM en estado cerrado: integración invisible de la zona de aguas dentro de una superficie continua de piedra.',
      en: 'Architectural iCLOM Island in closed state: invisible wet-zone integration within a continuous stone plane.',
      zh: '闭合态 iCLOM 建筑中岛：水区完全隐入连续石材平面。',
    },
  },
  {
    id: 'full_kitchen',
    code: '08',
    family: 'spaces_mobility',
    name: 'iCLOM Full Kitchen',
    shortLabel: 'Full Kitchen',
    categoryLabel: {
      es: 'Cocina Completa · Mobiliario y Electrodomésticos',
      en: 'Complete Kitchen · Cabinetry & Appliances',
      zh: '整体厨房 · 定制橱柜与家电协同',
    },
    stageLabel: {
      es: 'Sistema integral · Cooperación o I+D propia',
      en: 'Complete system · OEM cooperation or in-house R&D',
      zh: '整装体系 · 品牌协同或自研家电线',
    },
    summary: {
      es: 'Desarrollo de cocina completa bajo lenguaje de diseño iCLOM: mobiliario arquitectónico, columnas, islas y zonas de cocción con doble vía técnica para electrodomésticos (integración con fabricantes especialistas o línea propia de I+D).',
      en: 'Complete kitchen ecosystem under the iCLOM design language: architectural cabinetry, tall units, islands, and cooking zones with dual appliance engineering path (specialist OEM integration or proprietary R&D line).',
      zh: '基于 iCLOM 统一设计语言的整体厨房工程体系：包含高柜、岛台与烹饪区，家电端支持与顶级厂商协同集成或布局自主研发产品线。',
    },
    specs: [
      {
        label: { es: 'Sistema de mobiliario', en: 'Cabinetry system', zh: '橱柜模数体系' },
        value: {
          es: 'Modulación arquitectónica coherente con acabados Stone, acero y titanio',
          en: 'Architectural modularity aligned with Stone, stainless, and titanium finishes',
          zh: '与 Stone 石材、不锈钢及钛合金统一模数和质感标准',
        },
      },
      {
        label: { es: 'Estrategia electrodomésticos', en: 'Appliance engineering', zh: '家电工程路线' },
        value: {
          es: 'Integración OEM con fabricantes líderes o desarrollo propio en línea I+D iCLOM',
          en: 'OEM integration with leading makers or proprietary iCLOM R&D appliance line',
          zh: '支持与专业家电厂商协同集成，或推进 iCLOM 自研家电研发线',
        },
      },
      {
        label: { es: 'Instalaciones unificadas', en: 'Unified utilities', zh: '一体化管线' },
        value: {
          es: 'Arquitectura común de ventilación, domótica, iluminación y gestión de aguas',
          en: 'Unified ventilation, smart control, architectural lighting, and water routing',
          zh: '统一排风、智能控制、建筑照明及给排水管线标准',
        },
      },
      {
        label: { es: 'Proyección arquitectónica', en: 'Architectural rollout', zh: '空间延展' },
        value: {
          es: 'Base modular lista para viviendas unifamiliares, apartamentos y promociones iCLOM Living',
          en: 'Modular foundation ready for villas, apartments, and iCLOM Living developments',
          zh: '可直接复用于独立别墅、公寓及 iCLOM Living 整装项目',
        },
      },
    ],
    deliverables: [
      {
        es: 'Libro de modulación, cotas de encastre OEM y detalles constructivos de mobiliario',
        en: 'Modularity handbook, OEM cutout standards, and architectural joinery details',
        zh: '整体厨房模数手册、嵌入式家电开孔标准与节点大样图',
      },
      {
        es: 'Especificaciones de integración estética y funcional para electrodomésticos coordinados',
        en: 'Aesthetic and functional integration specs for coordinated kitchen appliances',
        zh: '协同家电外观一致性与功能集成技术规范',
      },
    ],
  },
  {
    id: 'caravan_yacht',
    code: '09',
    family: 'spaces_mobility',
    name: 'iCLOM Caravan & Yacht',
    shortLabel: 'Caravan & Yacht',
    categoryLabel: {
      es: 'Movilidad · RV y Náutica de Lujo',
      en: 'Mobility · Luxury RV & Marine',
      zh: '移动空间 · 房车与豪华游艇',
    },
    stageLabel: {
      es: 'Entornos compactos · Especificación marina',
      en: 'Compact spaces · Marine-grade spec',
      zh: '紧凑空间优化 · 船用级防腐规格',
    },
    summary: {
      es: 'Versiones especializadas para autocaravanas (Caravan) y embarcaciones de lujo (Yacht). Optimizan espacio útil transformando la zona de aguas en encimera continua, con fijación antivibración y resistencia a ambiente marino salino.',
      en: 'Specialized editions for motorhomes (Caravan) and luxury yachts (Yacht). Maximizes usable counter space in compact interiors with anti-vibration latching and marine salt-spray corrosion resistance.',
      zh: '面向高端房车（Caravan）与豪华游艇（Yacht）的专项版本。将紧凑空间的水槽瞬时转化为连续操作台，并具备抗震锁止与耐盐雾海洋防腐性能。',
    },
    specs: [
      {
        label: { es: 'Especificación Yacht', en: 'Yacht marine spec', zh: '游艇船用规格' },
        value: {
          es: 'Acero inoxidable AISI 316L marino o Titanio Grado 5 con sellado salino IP',
          en: 'Marine AISI 316L stainless steel or Grade 5 Titanium with salt-mist IP sealing',
          zh: '船用 AISI 316L 不锈钢或五级钛合金 + 防盐雾 IP 密封',
        },
      },
      {
        label: { es: 'Especificación Caravan', en: 'Caravan RV spec', zh: '房车 RV 规格' },
        value: {
          es: 'Estructura aligerada, cierre mecánico antivibración y bloque hidráulico compacto',
          en: 'Lightweight chassis, anti-vibration latch, and compact hydraulic manifold',
          zh: '轻量化结构、行车防震锁紧机构及紧凑型水路总成',
        },
      },
      {
        label: { es: 'Alimentación de a bordo', en: 'On-board power', zh: '车载/船载供电' },
        value: {
          es: 'Compatibilidad directa con sistemas de baja tensión 12 V / 24 V DC',
          en: 'Direct compatibility with 12 V / 24 V DC marine & RV electrical buses',
          zh: '原生适配房车与游艇 12 V / 24 V 直流低压供电系统',
        },
      },
      {
        label: { es: 'Drenaje dinámico', en: 'Dynamic drainage', zh: '动态防溢排水' },
        value: {
          es: 'Sifonado compacto y control de inclinación para navegación o ruta',
          en: 'Compact trap and pitch/roll-tolerant drainage for marine and road transit',
          zh: '紧凑型防臭存水弯与适配航行/行车倾角的排水设计',
        },
      },
    ],
    deliverables: [
      {
        es: 'Planos de envolvente compacta, reducción de masa y fijación antivibración',
        en: 'Compact envelope drawings, weight-reduction specs, and anti-vibration mounts',
        zh: '紧凑空间包络图、减重结构与抗震安装支架图纸',
      },
      {
        es: 'Protocolo de estanqueidad salina, tornillería 316L/Ti y esquema 12 V / 24 V DC',
        en: 'Salt-mist sealing protocol, 316L/Ti fasteners, and 12 V / 24 V DC wiring diagram',
        zh: '防盐雾密封标准、316L/钛紧固件清单及 12 V / 24 V 直流接线图',
      },
    ],
  },
  {
    id: 'bath',
    code: '10',
    family: 'bath_line',
    name: 'iCLOM Bath',
    shortLabel: 'Bath (F1)',
    categoryLabel: {
      es: 'Baño · Fase 1: Encimeras y Lavabos',
      en: 'Bath · Phase 1: Vanities & Basins',
      zh: '卫浴一期 · 隐藏式台面与洗手盆',
    },
    stageLabel: {
      es: 'Fase 1 · Único, doble, triple y cuádruple',
      en: 'Phase 1 · Single, double, triple & quad basins',
      zh: '一期工程 · 单盆及双/三/四联盆架构',
    },
    summary: {
      es: 'Primera fase de expansión a baño: encimera arquitectónica con lavabo integrado en formato único para residencial y configuraciones modulares de lavabo doble, triple o cuádruple para hoteles, salas de eventos y espacios públicos de alta ocupación.',
      en: 'Phase 1 bathroom rollout: architectural vanity countertop with integrated single basin for residential interiors, plus modular double, triple, and quadruple basin arrays for hotels, event venues, and high-traffic public spaces.',
      zh: '卫浴拓展第一阶段：面向住宅的单盆一体台面，以及面向酒店、宴会厅与高人流公共空间的双盆、三盆与四联盆模块化架构。',
    },
    specs: [
      {
        label: { es: 'Configuraciones', en: 'Basin configurations', zh: '台盆组合形式' },
        value: {
          es: 'Encimera con lavabo único · Doble · Triple · Cuádruple modular',
          en: 'Single basin · Double · Triple · Quadruple modular vanity counter',
          zh: '单盆 · 双联盆 · 三联盆 · 四联盆模块化台面',
        },
      },
      {
        label: { es: 'Casos de uso', en: 'Target environments', zh: '应用场景' },
        value: {
          es: 'Residencial de lujo y alta ocupación: hoteles, salas de eventos y espacios públicos',
          en: 'Luxury residential and high-occupancy venues: hotels, event halls, public spaces',
          zh: '高端住宅及高人流场所：酒店、会展宴会厅与高端公共空间',
        },
      },
      {
        label: { es: 'Ingeniería higiénica', en: 'Hygienic engineering', zh: '卫生与耐用工程' },
        value: {
          es: 'Superficie continua fácil de higienizar, ciclos intensivos y accionamiento sin contacto',
          en: 'Seamless easy-sanitize plane, high-cycle durability, and touchless activation',
          zh: '无缝易清洁平面、高频次使用耐久设计及无接触感应控制',
        },
      },
      {
        label: { es: 'Materiales', en: 'Materials', zh: '核心材质' },
        value: {
          es: 'Piedra CNC (iCLOM Stone), acero inoxidable 316 y acabados PVD / Titanio',
          en: 'CNC Stone (iCLOM Stone), AISI 316 stainless steel, and PVD / Titanium finishes',
          zh: 'CNC 石材 (iCLOM Stone)、AISI 316 不锈钢及 PVD / 钛合金饰面',
        },
      },
    ],
    deliverables: [
      {
        es: 'Planos modulares de encimera para 1, 2, 3 y 4 lavabos con colector de desagüe compartido',
        en: 'Modular vanity drawings for 1, 2, 3, and 4 basins with shared drainage manifold',
        zh: '1/2/3/4 联盆模块化台面图纸与共享排水总管设计',
      },
      {
        es: 'Especificación contract de ciclos intensivos, mantenimiento frontal y grifería empotrada',
        en: 'Contract high-cycle spec, front service access, and concealed faucet integration',
        zh: '商业高频使用耐久规范、前置检修结构及暗装龙头接口',
      },
    ],
  },
  {
    id: 'full_bath',
    code: '11',
    family: 'bath_line',
    name: 'iCLOM Full Bath',
    shortLabel: 'Full Bath (F2)',
    categoryLabel: {
      es: 'Baño · Fase 2: Baño Completo Diseño iCLOM',
      en: 'Bath · Phase 2: Complete iCLOM Bathroom',
      zh: '卫浴二期 · iCLOM 全套卫浴空间',
    },
    stageLabel: {
      es: 'Fase 2 · Sanitarios, ducha, bañera, lámparas y mobiliario',
      en: 'Phase 2 · Sanitaryware, shower, tub, lighting & furniture',
      zh: '二期工程 · 洁具、淋浴、浴缸、灯具与浴室家具',
    },
    summary: {
      es: 'Segunda fase de la división baño: baño completo con lenguaje de diseño integral iCLOM abarcando sanitarios, sistemas de ducha, bañera arquitectónica, lámparas e iluminación y mobiliario de baño en general.',
      en: 'Phase 2 bathroom division: complete bathroom ecosystem designed under the unified iCLOM identity, encompassing sanitaryware, shower systems, architectural bathtubs, lighting fixtures, and bathroom furniture.',
      zh: '卫浴事业部第二阶段：以统一的 iCLOM 设计语言打造完整卫浴空间，全面覆盖陶瓷洁具、淋浴系统、建筑感浴缸、灯具照明与整体浴室家具。',
    },
    specs: [
      {
        label: { es: 'Sanitarios y agua', en: 'Sanitaryware & wet zone', zh: '洁具与水区' },
        value: {
          es: 'Sanitarios suspendidos/integrados, columna y plato de ducha, y bañera diseño iCLOM',
          en: 'Integrated sanitaryware, shower systems/trays, and signature iCLOM bathtubs',
          zh: 'iCLOM 原创设计洁具、淋浴系统/底盆与建筑感浴缸',
        },
      },
      {
        label: { es: 'Iluminación y mobiliario', en: 'Lighting & cabinetry', zh: '照明与家具' },
        value: {
          es: 'Lámparas arquitectónicas IP44/IP65, espejos técnicos y mobiliario de baño integral',
          en: 'IP44/IP65 architectural lamps, technical mirrors, and complete bathroom furniture',
          zh: 'IP44/IP65 建筑灯具、功能镜柜及全套防水浴室家具',
        },
      },
      {
        label: { es: 'Integración con Fase 1', en: 'Phase 1 continuity', zh: '与一期衔接' },
        value: {
          es: 'Coherencia de materiales, acabados PVD y piedra CNC con las encimeras iCLOM Bath',
          en: 'Shared material language, PVD finishes, and CNC stone with iCLOM Bath vanities',
          zh: '与 iCLOM Bath 台面共享石材、PVD 金属质感与极简线条',
        },
      },
      {
        label: { es: 'Escalado de proyectos', en: 'Project scalability', zh: '工程化适配' },
        value: {
          es: 'Preparado para suites de hotel, vivienda singular y promociones iCLOM Living',
          en: 'Engineered for hotel suites, private residences, and iCLOM Living developments',
          zh: '完整适配高端酒店套房、私宅及 iCLOM Living 地产项目',
        },
      },
    ],
    deliverables: [
      {
        es: 'Catálogo técnico maestro de sanitarios, ducha, bañera, lámparas y mobiliario de baño',
        en: 'Master technical catalog for sanitaryware, shower, bathtub, lamps, and furniture',
        zh: '洁具、淋浴、浴缸、灯具与浴室家具总成技术目录',
      },
      {
        es: 'Planos de coordinación MEP (fontanería empotrada, drenajes lineales e iluminación IP)',
        en: 'MEP coordination drawings (concealed plumbing, linear drains, and IP lighting)',
        zh: '卫浴水电预埋协同图纸（暗装管路、线性排水与防水照明）',
      },
    ],
  },
];

export function getEngineeringSection(id: EngineeringSubsection): EngineeringSectionMeta {
  return ENGINEERING_SECTIONS.find((s) => s.id === id) ?? ENGINEERING_SECTIONS[0];
}

export function pickText(text: LocalizedText, lang: LangCode): string {
  return text[lang] ?? text.es;
}
