import {
  ENGINEERING_SECTIONS,
  type EngineeringFamilyId,
  type LocalizedText,
  type ProductLegalScope,
} from '@/data/engineeringSections';
import type { EngineeringSubsection, VaultDocument } from '@/types/database';

export type LegalProductSectionId = 'general' | EngineeringSubsection;
export type RdProductSectionId = EngineeringSubsection | 'ideas_hub';

export interface ProductSectionItem<TId extends string = string> {
  id: TId;
  code: string;
  family: Exclude<EngineeringFamilyId, 'all'> | 'general' | 'ideas';
  name: string;
  shortLabel: string;
  subtitle: LocalizedText;
}

export interface RdSectionDetail {
  id: RdProductSectionId;
  code: string;
  name: string;
  categoryLabel: LocalizedText;
  stageLabel: LocalizedText;
  explanation: LocalizedText;
  focusAreas: LocalizedText[];
  ipRule: LocalizedText;
}

export interface LegalSectionDetail {
  id: LegalProductSectionId;
  code: string;
  name: string;
  categoryLabel: LocalizedText;
  explanation: LocalizedText;
  scope: ProductLegalScope;
}

export const PRODUCT_TAG_PREFIX = 'product:';

export function makeProductTag(sectionId: string): string {
  return `${PRODUCT_TAG_PREFIX}${sectionId}`;
}

export function extractProductTag(description: string | null | undefined): string | null {
  if (!description) return null;
  const trimmed = description.trim();
  if (!trimmed.startsWith(PRODUCT_TAG_PREFIX)) return null;
  const value = trimmed.slice(PRODUCT_TAG_PREFIX.length).split(/\s+/)[0]?.trim();
  return value || null;
}

export function matchesProductSection(
  doc: VaultDocument,
  sectionId: string,
  fallbackSectionId: string
): boolean {
  const tag = extractProductTag(doc.description);
  if (tag) return tag === sectionId;
  return sectionId === fallbackSectionId;
}

// -----------------------------------------------------------------------------
// LEGAL & IP SECTIONS (00 General + 01 V1.0 -> 11 Full Bath)
// -----------------------------------------------------------------------------
const LEGAL_DETAILS_BY_PRODUCT: Record<EngineeringSubsection, ProductLegalScope> = {
  v1_0: {
    ipHeadline: {
      es: 'Patente núcleo iCLOM Kitchen V1.0 y diseño industrial',
      en: 'Core iCLOM Kitchen V1.0 patent & industrial design',
      zh: 'iCLOM Kitchen V1.0 核心专利与外观设计',
    },
    ipItems: [
      {
        es: 'Patente de invención / modelo de utilidad del fregadero enrasado ocultable y cinemática eje hueco GT2',
        en: 'Invention patent / utility model for flush concealed sink and GT2 hollow-shaft kinematics',
        zh: '齐平隐藏式水槽与 GT2 空心轴机构发明专利/实用新型',
      },
      {
        es: 'Registros de diseño industrial y marca principal iCLOM / iCLOM Kitchen',
        en: 'Industrial design registrations and primary iCLOM / iCLOM Kitchen trademark',
        zh: '工业外观设计登记及 iCLOM / iCLOM Kitchen 主商标注册',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos NNN y contratos firmados aplicables a V1.0',
      en: 'Signed NNN & production agreements for V1.0',
      zh: '适用于 V1.0 的 NNN 及已签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN firmados con proveedores CNC, ingenieros y socios de fabricación',
        en: 'Signed NNN agreements with CNC suppliers, engineers, and manufacturing partners',
        zh: '与 CNC 供应商、工程师及制造伙伴签署的 NNN 保密协议',
      },
      {
        es: 'Contratos firmados de licencia de fabricación, calidad y custodia de planos V1.0',
        en: 'Signed manufacturing license, quality assurance, and V1.0 drawing custody agreements',
        zh: '已签署的 V1.0 制造许可、质量验收及图纸保管协议',
      },
    ],
  },
  v2_0: {
    ipHeadline: {
      es: 'Propiedad industrial V2.0 motorizada y Full Touch',
      en: 'Motorized V2.0 & Full Touch intellectual property',
      zh: 'V2.0 电动版与 Full Touch 知识产权',
    },
    ipItems: [
      {
        es: 'Solicitudes de patente / modelo de utilidad de actuador lineal helicoidal interno en puerta',
        en: 'Patent / utility model filings for door-integrated linear helical actuator',
        zh: '门体内置螺旋直线电机发明专利/实用新型申请文件',
      },
      {
        es: 'Protección de interfaz capacitiva Full Touch sin manillas y kit de actualización V1.0 → V2.0',
        en: 'Protection of handleless Full Touch capacitive UI and V1.0 → V2.0 upgrade kit',
        zh: '无把手 Full Touch 触控界面及 V1.0 → V2.0 升级套件保护文件',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados de electrónica, firmware y fabricación V2.0',
      en: 'Signed electronics, firmware & V2.0 manufacturing agreements',
      zh: 'V2.0 电子、固件及制造签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN específicos para acceso a esquemas eléctricos 24 V y firmware',
        en: 'Specific NNN agreements covering 24 V electrical schematics and firmware access',
        zh: '针对 24 V 电路图与固件访问的专项 NNN 协议',
      },
      {
        es: 'Adendas y contratos firmados de cesión de desarrollos y fabricación V2.0',
        en: 'Signed addenda, IP assignment deeds, and V2.0 production contracts',
        zh: '已签署的研发归属确认书与 V2.0 生产合同',
      },
    ],
  },
  titanium_series: {
    ipHeadline: {
      es: 'Marca y registros de gama iCLOM Titanium Series',
      en: 'iCLOM Titanium Series trademark & design filings',
      zh: 'iCLOM Titanium Series 商标与设计登记',
    },
    ipItems: [
      {
        es: 'Registro de denominación iCLOM Titanium Series y certificados de diseño exclusivo',
        en: 'iCLOM Titanium Series naming registration and exclusive design certificates',
        zh: 'iCLOM Titanium Series 商标登记与专属外观证书',
      },
      {
        es: 'Documentación de trazabilidad de aleación Titanio Grado 5 y especificación PVD',
        en: 'Grade 5 Titanium traceability certificates and PVD process IP records',
        zh: '五级钛合金溯源认证与 PVD 工艺知识产权记录',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados para la línea Titanium Series',
      en: 'Signed agreements for Titanium Series',
      zh: 'Titanium Series 已签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN con talleres de mecanizado CNC 5 ejes y especialistas PVD',
        en: 'Signed NNN agreements with 5-axis CNC workshops and PVD finish specialists',
        zh: '与五轴 CNC 工厂及 PVD 镀膜专家签署的 NNN 协议',
      },
      {
        es: 'Contratos firmados de suministro, homologación y control metrológico',
        en: 'Signed supply, qualification, and metrology quality contracts',
        zh: '已签署的钛合金供应、认证与计量质控合同',
      },
    ],
  },
  peripherals: {
    ipHeadline: {
      es: 'Marca y patentes de interfaz iCLOM Peripherals',
      en: 'iCLOM Peripherals trademark & interface IP',
      zh: 'iCLOM Peripherals 商标与接口专利',
    },
    ipItems: [
      {
        es: 'Registro de marca iCLOM Peripherals y protección del módulo de ósmosis con salidas eléctrica e hidráulica',
        en: 'iCLOM Peripherals trademark and IP for osmosis module with electrical & hydraulic outputs',
        zh: 'iCLOM Peripherals 商标及带水电输出口外置净水机专利文件',
      },
      {
        es: 'Registros del sistema externo de depósito y bomba de gel lavavajillas bajo demanda',
        en: 'Filings for external dish-gel reservoir and on-demand dosing pump system',
        zh: '外置洗洁精储液罐与按需定量泵专利/设计文件',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados con fabricantes de periféricos',
      en: 'Signed agreements with peripheral suppliers',
      zh: '外设供应链签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN y de no elusión con proveedores OEM de ósmosis y bombas dosificadoras',
        en: 'Signed NNN & non-circumvention deeds with osmosis and dosing pump OEMs',
        zh: '与净水机及定量泵 OEM 厂商签署的 NNN 防绕过协议',
      },
      {
        es: 'Contratos firmados de suministro exclusivo y certificaciones alimentarias/eléctricas',
        en: 'Signed exclusive supply contracts and food-grade/electrical compliance deeds',
        zh: '已签署的专属供应合同及食品级/电气合规确认书',
      },
    ],
  },
  pick_tea: {
    ipHeadline: {
      es: 'Marca y propiedad industrial de iCLOM Pick Tea',
      en: 'iCLOM Pick Tea trademark & thermal IP',
      zh: 'iCLOM Pick Tea 商标与热工专利',
    },
    ipItems: [
      {
        es: 'Registro de marca iCLOM Pick Tea en jurisdicciones objetivo',
        en: 'iCLOM Pick Tea trademark registrations in target jurisdictions',
        zh: '目标司法管辖区的 iCLOM Pick Tea 商标注册文件',
      },
      {
        es: 'Patente / modelo de utilidad del acoplamiento plug-and-play a ósmosis, bloque thick-film 220 V y conducto PTFE/NTC',
        en: 'Patent / utility model for osmosis plug-and-play coupling, 220 V thick-film block & PTFE/NTC routing',
        zh: '直插净水耦合、220 V 厚膜加热与 PTFE/NTC 控温专利/实用新型',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados de desarrollo y certificación Pick Tea',
      en: 'Signed Pick Tea engineering & compliance agreements',
      zh: 'Pick Tea 研发与认证签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN con proveedores de resistencias thick-film 316 y electrónica térmica',
        en: 'Signed NNN agreements with 316 thick-film heater and thermal sensor suppliers',
        zh: '与 316 厚膜加热块及热敏传感供应商签署的 NNN 协议',
      },
      {
        es: 'Contratos firmados de fabricación, seguridad eléctrica CE/CCC y comercialización',
        en: 'Signed manufacturing, CE/CCC electrical safety, and commercialization agreements',
        zh: '已签署的制造、CE/CCC 电气安全认证与商业化协议',
      },
    ],
  },
  stone: {
    ipHeadline: {
      es: 'Marca Clase 19 y geometrías CNC iCLOM Stone',
      en: 'Class 19 trademark & CNC geometries for iCLOM Stone',
      zh: '第 19 类商标与 iCLOM Stone CNC 几何专利',
    },
    ipItems: [
      {
        es: 'Registro de marca iCLOM Stone (Clase 19) para piedra natural, piedras exóticas y piedra técnica',
        en: 'iCLOM Stone trademark (Class 19) covering natural, exotic, and engineered stone',
        zh: '覆盖天然石、奢石与人造石的 iCLOM Stone（第 19 类）商标',
      },
      {
        es: 'Protección de geometrías de ensamblaje, tapas de piedra y mecanizados CNC exclusivos',
        en: 'Protection of proprietary stone assembly geometries, inlays, and CNC profiles',
        zh: '专属石材拼接几何、石材盖板与 CNC 铣型工业产权文件',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados con marmolistas y socios Stone',
      en: 'Signed agreements with stone fabricators & partners',
      zh: '石材加工厂与合作伙伴签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN y licencia de uso de plantillas DXF/STEP con marmolistas homologados',
        en: 'Signed NNN & DXF/STEP template license agreements with certified fabricators',
        zh: '与认证石材加工厂签署的 NNN 及 DXF/STEP 图纸使用许可',
      },
      {
        es: 'Contratos firmados de fabricación y distribución exclusiva de encimeras iCLOM Stone',
        en: 'Signed manufacturing and exclusive distribution agreements for iCLOM Stone',
        zh: '已签署的 iCLOM Stone 台面制造与经销协议',
      },
    ],
  },
  island: {
    ipHeadline: {
      es: 'Marca y diseño industrial de iCLOM Island',
      en: 'iCLOM Island trademark & industrial design',
      zh: 'iCLOM Island 商标与工业外观设计',
    },
    ipItems: [
      {
        es: 'Registro de marca iCLOM Island y depósitos de diseño industrial de isla monobloque',
        en: 'iCLOM Island trademark registration and monolithic island design deposits',
        zh: 'iCLOM Island 商标及一体化中岛工业外观设计登记',
      },
      {
        es: 'Protección de arquitectura de bastidor modular y registros ocultos de instalaciones',
        en: 'IP documentation for modular frame architecture and concealed utility bays',
        zh: '模块化框架结构与隐藏设备仓知识产权归档',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados de mobiliario y fabricación Island',
      en: 'Signed Island cabinetry & fabrication agreements',
      zh: '中岛家具制造与合作签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN con fabricantes de mobiliario, estructuras metálicas y showrooms',
        en: 'Signed NNN agreements with cabinetry makers, metal fabricators, and showrooms',
        zh: '与橱柜制造商、金属结构厂及展厅签署的 NNN 协议',
      },
      {
        es: 'Contratos firmados de co-fabricación y licencia de marca iCLOM Island',
        en: 'Signed co-manufacturing and iCLOM Island brand licensing contracts',
        zh: '已签署的联合制造与 iCLOM Island 品牌授权合同',
      },
    ],
  },
  full_kitchen: {
    ipHeadline: {
      es: 'Marca iCLOM Full Kitchen y propiedad industrial integral',
      en: 'iCLOM Full Kitchen trademark & system IP',
      zh: 'iCLOM Full Kitchen 商标与整装知识产权',
    },
    ipItems: [
      {
        es: 'Registro de marca iCLOM Full Kitchen y protección de identidad visual de mobiliario completo',
        en: 'iCLOM Full Kitchen trademark and complete cabinetry design protection',
        zh: 'iCLOM Full Kitchen 商标及整体厨房外观设计保护',
      },
      {
        es: 'Registros derivados de electrodomésticos propios o soluciones integradas de cocina',
        en: 'Filings for proprietary appliances or integrated kitchen system solutions',
        zh: '自研家电或一体化厨房集成方案衍生专利登记',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados con socios de cocina y electrodomésticos',
      en: 'Signed kitchen & appliance partner agreements',
      zh: '整体厨房与家电伙伴签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN y memorandos firmados con fabricantes de electrodomésticos o inversores',
        en: 'Signed NNNs and MOUs with appliance manufacturers or strategic partners',
        zh: '与家电制造商或战略投资方签署的 NNN 与合作备忘录',
      },
      {
        es: 'Contratos firmados de fabricación integral, suministro de módulos y distribución',
        en: 'Signed turnkey manufacturing, core module supply, and distribution contracts',
        zh: '已签署的整装制造、主机配套供应及经销合同',
      },
    ],
  },
  caravan_yacht: {
    ipHeadline: {
      es: 'Marcas y patentes sectoriales Caravan & Yacht',
      en: 'Caravan & Yacht sector trademarks & patents',
      zh: '房车与游艇专项商标及专利',
    },
    ipItems: [
      {
        es: 'Registros de marcas iCLOM Caravan e iCLOM Yacht',
        en: 'iCLOM Caravan and iCLOM Yacht trademark registrations',
        zh: 'iCLOM Caravan 与 iCLOM Yacht 专项商标注册',
      },
      {
        es: 'Protección de mecanismos de cierre antivibración, estanqueidad salina y drenaje dinámico',
        en: 'IP filings for anti-vibration locking, marine sealing, and pitch-tolerant drainage',
        zh: '行车防震锁止、船用盐雾密封与动态排水专利文件',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados con astilleros y carroceros RV',
      en: 'Signed shipyard & RV OEM agreements',
      zh: '船厂与房车整车厂签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN firmados con astilleros, estudios navales y fabricantes de autocaravanas',
        en: 'Signed NNNs with shipyards, marine studios, and luxury RV builders',
        zh: '与游艇船厂、船舶设计所及房车厂商签署的 NNN 协议',
      },
      {
        es: 'Contratos firmados de homologación OEM y suministro náutico/RV',
        en: 'Signed OEM qualification and marine/RV supply agreements',
        zh: '已签署的 OEM 认证及船用/房车配套供货合同',
      },
    ],
  },
  bath: {
    ipHeadline: {
      es: 'Marca y diseños industriales iCLOM Bath (Fase 1)',
      en: 'iCLOM Bath (Phase 1) trademark & industrial designs',
      zh: 'iCLOM Bath（一期）商标与工业设计专利',
    },
    ipItems: [
      {
        es: 'Registro de marca iCLOM Bath y protección de encimeras con lavabo único, doble, triple y cuádruple',
        en: 'iCLOM Bath trademark and IP for single, double, triple, and quadruple basin vanities',
        zh: 'iCLOM Bath 商标及单盆/双/三/四联盆台面工业设计登记',
      },
      {
        es: 'Modelos de utilidad de drenaje oculto y accionamiento higiénico para alta ocupación',
        en: 'Utility models for concealed drainage and high-occupancy hygienic actuation',
        zh: '面向高人流场所的隐藏式排水与卫生驱动实用新型专利',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados de desarrollo y canal contract Bath',
      en: 'Signed Bath manufacturing & hospitality agreements',
      zh: '卫浴一期制造与酒店工程签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN firmados con fabricantes de baño, estudios hoteleros y prescriptores',
        en: 'Signed NNNs with bath fabricators, hotel design studios, and specifiers',
        zh: '与卫浴工厂、酒店设计机构及工程总包签署的 NNN 协议',
      },
      {
        es: 'Contratos firmados de explotación territorial y suministro para hoteles y espacios públicos',
        en: 'Signed territorial exploitation and contract supply agreements for venues',
        zh: '已签署的区域运营许可及酒店/公共空间工程供货协议',
      },
    ],
  },
  full_bath: {
    ipHeadline: {
      es: 'Marca y diseños de colección iCLOM Full Bath (Fase 2)',
      en: 'iCLOM Full Bath (Phase 2) trademark & collection designs',
      zh: 'iCLOM Full Bath（二期）商标与全套设计专利',
    },
    ipItems: [
      {
        es: 'Registro de marca iCLOM Full Bath y registros de diseño de sanitarios, ducha y bañera',
        en: 'iCLOM Full Bath trademark and design filings for sanitaryware, shower, and bathtub',
        zh: 'iCLOM Full Bath 商标及洁具、淋浴与浴缸外观专利文件',
      },
      {
        es: 'Protección de lámparas arquitectónicas de baño y mobiliario integral diseño iCLOM',
        en: 'Design protection for architectural bathroom lamps and complete iCLOM bath furniture',
        zh: '卫浴建筑灯具与整体浴室家具原创外观设计登记',
      },
    ],
    agreementsHeadline: {
      es: 'Acuerdos firmados para colección Full Bath',
      en: 'Signed Full Bath collection agreements',
      zh: 'Full Bath 全套卫浴签署协议',
    },
    agreementsItems: [
      {
        es: 'Acuerdos NNN con fabricantes cerámicos, iluminación IP, grifería y mobiliario de baño',
        en: 'Signed NNNs with ceramic, IP lighting, brassware, and bathroom cabinetry makers',
        zh: '与陶瓷洁具、防水照明、五金及浴室柜厂商签署的 NNN 协议',
      },
      {
        es: 'Contratos firmados de co-desarrollo, licencia de colección y suministro para proyectos',
        en: 'Signed co-development, collection licensing, and turnkey project supply deeds',
        zh: '已签署的联合开发、系列授权与整装工程供货合同',
      },
    ],
  },
};

export const LEGAL_SECTIONS: LegalSectionDetail[] = [
  {
    id: 'general',
    code: '00',
    name: 'Marco General y Corporativo',
    categoryLabel: {
      es: 'Transversal · Marca Matriz y NNN Marco',
      en: 'Cross-Product · Master Brand & Framework NNN',
      zh: '通用框架 · 主品牌与总 NNN 协议',
    },
    explanation: {
      es: 'Repositorio legal transversal para la marca matriz iCLOM, acuerdos NNN marco firmados con terceros y escrituras o registros generales no vinculados a una sola línea de producto.',
      en: 'Cross-product legal vault for the master iCLOM brand, umbrella NNN agreements signed with third parties, and general filings not tied to a single product line.',
      zh: '跨产品线法务通用目录，存放 iCLOM 主品牌注册文件、与第三方签署的总框架 NNN 协议及全局性知识产权档案。',
    },
    scope: {
      ipHeadline: {
        es: 'Propiedad industrial matriz y cartera global de marcas',
        en: 'Master IP & global trademark portfolio',
        zh: '核心知识产权与全球商标组合',
      },
      ipItems: [
        {
          es: 'Certificados matriz de marca iCLOM (EUIPO, OEPM, WIPO, CNIPA) y prioridades internacionales',
          en: 'Master iCLOM trademark certificates (EUIPO, OEPM, WIPO, CNIPA) and priority filings',
          zh: 'iCLOM 主商标注册证（EUIPO、OEPM、WIPO、CNIPA）及国际优先权文件',
        },
        {
          es: 'Actas de titularidad, cesiones de derechos de diseño y registros transversales',
          en: 'Ownership deeds, design IP assignments, and cross-line filings',
          zh: '权属声明、设计版权转让书及跨系列注册档案',
        },
      ],
      agreementsHeadline: {
        es: 'Acuerdos NNN marco y contratos corporativos firmados',
        en: 'Umbrella NNN & signed corporate agreements',
        zh: '总框架 NNN 与企业级已签署合同',
      },
      agreementsItems: [
        {
          es: 'Acuerdos NNN bilaterales ES/ZH firmados antes del acceso a documentación técnica',
          en: 'Signed dual-language ES/ZH NNN agreements executed prior to technical disclosure',
          zh: '技术资料披露前签署的中西双语 NNN 保密/不使用/不规避协议',
        },
        {
          es: 'Acuerdos marco de colaboración, confidencialidad y licencias firmadas',
          en: 'Executed framework collaboration, confidentiality, and master license deeds',
          zh: '已签署的战略合作总框架、保密及总许可合同',
        },
      ],
    },
  },
  ...ENGINEERING_SECTIONS.map((sec) => ({
    id: sec.id as LegalProductSectionId,
    code: sec.code,
    name: sec.name,
    categoryLabel: sec.categoryLabel,
    explanation: {
      es: `Sección legal y de propiedad industrial dedicada a ${sec.name}. Centraliza las patentes, modelos de utilidad, diseños industriales y marcas de este producto junto a sus acuerdos NNN y contratos firmados.`,
      en: `Dedicated legal and IP vault section for ${sec.name}. Centralizes patents, utility models, industrial designs, and trademarks for this product alongside its signed NNN and commercial agreements.`,
      zh: `${sec.name} 专属法务与知识产权目录，集中保管该产品线的专利、实用新型、外观设计、商标证书及已签署的 NNN 与合同文件。`,
    },
    scope: LEGAL_DETAILS_BY_PRODUCT[sec.id],
  })),
];

export const LEGAL_SELECTOR_ITEMS: ProductSectionItem<LegalProductSectionId>[] = [
  {
    id: 'general',
    code: '00',
    family: 'general',
    name: 'Marco General',
    shortLabel: 'Marco General',
    subtitle: {
      es: 'Marca matriz · NNN marco',
      en: 'Master IP · Umbrella NNN',
      zh: '主品牌 · 通用 NNN',
    },
  },
  ...ENGINEERING_SECTIONS.map((sec) => ({
    id: sec.id as LegalProductSectionId,
    code: sec.code,
    family: sec.family,
    name: sec.name,
    shortLabel: sec.shortLabel,
    subtitle: sec.categoryLabel,
  })),
];

export function getLegalSection(id: LegalProductSectionId): LegalSectionDetail {
  return LEGAL_SECTIONS.find((s) => s.id === id) ?? LEGAL_SECTIONS[0];
}

// -----------------------------------------------------------------------------
// R&D FUTURE SECTIONS (01 V1.0 -> 11 Full Bath + 12 Hub de Ideas)
// -----------------------------------------------------------------------------
const RD_DETAILS_BY_PRODUCT: Record<
  EngineeringSubsection,
  {
    explanation: LocalizedText;
    focusAreas: LocalizedText[];
    stageLabel: LocalizedText;
  }
> = {
  v1_0: {
    stageLabel: {
      es: 'Optimización base · Retrocompatibilidad',
      en: 'Core optimization · Retro-compatibility',
      zh: '基础架构优化 · 向下兼容',
    },
    explanation: {
      es: 'Espacio de I+D destinado a refinar la plataforma base V1.0: reducción de tolerancias CNC, mejora de sellado acústico/hidráulico, optimización del módulo UVC con cristal de cuarzo y simplificación del salto modular a V2.0.',
      en: 'R&D track dedicated to refining the V1.0 base platform: tighter CNC tolerances, acoustic/hydraulic sealing upgrades, quartz UVC efficiency, and streamlined modular upgrade path to V2.0.',
      zh: '针对 V1.0 基础平台的研发改进目录：CNC 公差精进、防水隔音密封优化、石英 UVC 效率提升以及 V1.0 → V2.0 升级接口简化。',
    },
    focusAreas: [
      {
        es: 'Nuevas geometrías de bisagra y eje hueco para reducir desgaste y mantenimiento',
        en: 'Next-gen hinge and hollow-shaft geometries for lower wear and maintenance',
        zh: '新一代铰链与空心轴几何结构，降低磨损与维护成本',
      },
      {
        es: 'Evolución del encapsulado óptico UVC en cuarzo y sensores de seguridad en apertura',
        en: 'Improved quartz UVC optical housing and lid-opening safety interlocks',
        zh: '石英 UVC 光学封装与开盖安全联锁升级',
      },
    ],
  },
  v2_0: {
    stageLabel: {
      es: 'Actuación interna · Full Touch · Conectividad',
      en: 'Internal actuation · Full Touch · Connectivity',
      zh: '内置驱动 · 全触控 · 智能互联',
    },
    explanation: {
      es: 'Laboratorio de evolución para la puerta motorizada V2.0: integración de actuador lineal helicoidal interno (ID-01), sensores táctiles capacitivos Full Touch resistentes a agua caliente/vapor y capa conectada Bluetooth/Wi-Fi + App.',
      en: 'Evolution lab for the motorized V2.0 door: internal helical linear actuator (ID-01), steam-immune Full Touch capacitive sliders, and Bluetooth/Wi-Fi + App control layer.',
      zh: 'V2.0 电动门体演进研发室：内置螺旋直线执行器（ID-01）、抗蒸汽误触 Full Touch 电容滑条及蓝牙/Wi-Fi + App 控制架构。',
    },
    focusAreas: [
      {
        es: 'Control de par suave, detección anti-atrapamiento y calibración automática de cierre',
        en: 'Soft-torque control, anti-pinch detection, and automatic flush-close calibration',
        zh: '柔性扭矩控制、防夹检测与自动齐平闭合校准',
      },
      {
        es: 'Firmware OTA, diagnósticos preventivos y perfiles de usuario desde App iCLOM',
        en: 'OTA firmware, preventive diagnostics, and user presets via the iCLOM App',
        zh: 'OTA 固件升级、预防性诊断及 iCLOM App 个人偏好配置',
      },
    ],
  },
  titanium_series: {
    stageLabel: {
      es: 'Metalurgia avanzada · Acabados PVD',
      en: 'Advanced metallurgy · PVD finishes',
      zh: '先进冶金 · PVD 镀膜工艺',
    },
    explanation: {
      es: 'Investigación en mecanizado de alta eficiencia para Titanio Grado 5, nuevos recubrimientos PVD hidrofóbicos anti-huella y aligeramiento estructural sin comprometer rigidez.',
      en: 'Research into high-efficiency Grade 5 Titanium machining, hydrophobic anti-fingerprint PVD coatings, and structural weight optimization without losing rigidity.',
      zh: '五级钛合金高效精密加工、疏水防指纹 PVD 新型镀层以及高刚度轻量化结构研究。',
    },
    focusAreas: [
      {
        es: 'Paleta de acabados PVD de ultra-dureza y tratamientos superficiales anti-rayado',
        en: 'Ultra-hard PVD finish palette and scratch-resistant surface treatments',
        zh: '超高硬度 PVD 色系与抗划伤表面处理工艺',
      },
      {
        es: 'Optimización de estrategias CAM 5 ejes y ensamblaje sin tornillería visible',
        en: '5-axis CAM strategy optimization and zero-visible-fastener assembly',
        zh: '五轴 CAM 加工路径优化与零可见螺钉装配结构',
      },
    ],
  },
  peripherals: {
    stageLabel: {
      es: 'Hidráulica inteligente · Módulos bajo encimera',
      en: 'Smart hydraulics · Under-counter modules',
      zh: '智能水路 · 台下外设演进',
    },
    explanation: {
      es: 'Desarrollo de nuevas generaciones de módulos auxiliares bajo encimera: compactación del equipo de ósmosis externo con bus de salidas eléctrica/hidráulica, telemetría de filtros y dosificación de precisión para la bomba de gel.',
      en: 'Next-gen under-counter peripheral development: compact external osmosis with standardized electrical/hydraulic expansion bus, filter telemetry, and precision gel pump dosing.',
      zh: '下一代台下外设研发：更紧凑的带标准水电扩展总线外置净水机、滤芯寿命传感及洗洁精泵精准计量演进。',
    },
    focusAreas: [
      {
        es: 'Estándar de puerto de expansión rápida para futuros accesorios enchufables',
        en: 'Standardized quick-expansion port for future plug-in under-counter modules',
        zh: '面向未来即插外设的标准化台下快接扩展总线',
      },
      {
        es: 'Bombas peristálticas silenciosas y sensores de nivel de gel integrados',
        en: 'Ultra-quiet peristaltic pumps and integrated gel reservoir level sensing',
        zh: '超静音蠕动泵与洗洁精余量智能检测',
      },
    ],
  },
  pick_tea: {
    stageLabel: {
      es: 'Termohidráulica · Precisión térmica 85–95 °C',
      en: 'Thermo-hydraulics · 85–95 °C precision',
      zh: '热工水路 · 85–95 °C 精准温控',
    },
    explanation: {
      es: 'I+D térmica para el módulo enchufable Pick Tea: mejora de tiempos de respuesta en bloque thick-film 220 V inox 316, aislamiento térmico PTFE de mínima pérdida, precisión NTC en boquilla y perfiles de temperatura por tipo de infusión.',
      en: 'Thermal R&D for the Pick Tea plug-in module: faster 316 stainless 220 V thick-film response, low-loss PTFE insulation, nozzle NTC precision, and temperature presets per infusion type.',
      zh: 'Pick Tea 即插模块热工研发：316 不锈钢 220 V 厚膜极速升温、低热损 PTFE 隔热管路、喷嘴 NTC 精准控温及多茶类温度预设。',
    },
    focusAreas: [
      {
        es: 'Supresión de vapor y salpicaduras a alta temperatura en boquilla compacta',
        en: 'Steam suppression and splash-free laminar flow at high nozzle temperatures',
        zh: '紧凑出水口高温防蒸汽与层流防溅技术',
      },
      {
        es: 'Protección antical y autolimpieza térmica manteniendo 24 V estrictos en la puerta',
        en: 'Anti-scale protection and thermal purge while preserving strict 24 V door isolation',
        zh: '防结垢与热冲洗自清洁，同时严守门体 24 V 电气隔离',
      },
    ],
  },
  stone: {
    stageLabel: {
      es: 'Materiales pétreos · Geometrías CNC',
      en: 'Stone engineering · CNC geometries',
      zh: '石材工程 · CNC 工艺创新',
    },
    explanation: {
      es: 'Investigación en nuevos compuestos de refuerzo trasero para piedras exóticas frágiles, reducción de espesores en tapas móviles de piedra y fijaciones ocultas de desmontaje rápido para marmolistas.',
      en: 'Research on ultra-thin backing reinforcements for fragile exotic stones, lighter stone door inlays, and quick-release concealed anchors for fabricators.',
      zh: '针对易碎奢石的超薄背面加强复合技术、轻量化石材门板镶嵌及便于加工厂装配的隐藏式快拆锚固。',
    },
    focusAreas: [
      {
        es: 'Laminado estructural en piedras exóticas translúcidas o de alta porosidad',
        en: 'Structural lamination for translucent or high-porosity exotic stones',
        zh: '透光或高孔隙奢石的结构复合增强工艺',
      },
      {
        es: 'Juntas enrasadas invisibles resistentes a choque térmico y humedad continua',
        en: 'Invisible flush joints resistant to thermal shock and continuous moisture',
        zh: '耐冷热冲击与长期潮湿的隐形齐平接缝技术',
      },
    ],
  },
  island: {
    stageLabel: {
      es: 'Arquitectura monobloque · Integración oculta',
      en: 'Monolithic architecture · Concealed systems',
      zh: '一体化中岛 · 隐藏集成研发',
    },
    explanation: {
      es: 'Desarrollo de nuevas tipologías de isla iCLOM: bastidores ultraligeros pre-cableados en fábrica, superficies inductivas ocultas bajo piedra y accesos motorizados a la bahía técnica inferior.',
      en: 'Development of next-gen iCLOM Islands: factory pre-wired lightweight frames, concealed under-stone induction zones, and effortless technical bay access.',
      zh: '新一代 iCLOM Island 研发：工厂预布线轻量化骨架、石材下隐藏电磁烹饪区及隐藏式设备仓便捷检修结构。',
    },
    focusAreas: [
      {
        es: 'Arquitectura plug-and-install para montaje rápido en obra o showroom',
        en: 'Plug-and-install architecture for rapid site and showroom commissioning',
        zh: '面向工地与展厅的即插即装模块化中岛体系',
      },
      {
        es: 'Iluminación perimetral integrada y gestión térmica de bahía bajo encimera',
        en: 'Integrated perimeter lighting and under-counter bay thermal management',
        zh: '嵌入式氛围照明与台下设备仓静音散热方案',
      },
    ],
  },
  full_kitchen: {
    stageLabel: {
      es: 'Cocina integral · Línea I+D electrodomésticos',
      en: 'Complete kitchen · Appliance R&D track',
      zh: '整体厨房 · 自研家电研发路线',
    },
    explanation: {
      es: 'Sección estratégica de I+D para cocina completa iCLOM: definición del lenguaje constructivo del mobiliario integral y línea de investigación abierta para cooperación con fabricantes de electrodomésticos o desarrollo de electrodomésticos propios iCLOM.',
      en: 'Strategic R&D track for iCLOM Full Kitchen: complete cabinetry engineering standards and open research path for OEM appliance partnerships or proprietary iCLOM appliances.',
      zh: 'iCLOM Full Kitchen 战略研发区：制定整体橱柜工程标准，并推进与专业家电厂协同或自研 iCLOM 专属家电的前瞻研究。',
    },
    focusAreas: [
      {
        es: 'Conceptos de electrodomésticos ocultables coherentes con la estética enrasada iCLOM',
        en: 'Concealable appliance concepts aligned with the flush iCLOM aesthetic',
        zh: '契合 iCLOM 极简隐藏美学的嵌入式/隐藏式家电概念',
      },
      {
        es: 'Ecosistema domótico unificado de cocina (iluminación, extracción, agua y energía)',
        en: 'Unified smart kitchen orchestration (lighting, extraction, water, and energy)',
        zh: '厨房一体化智能协同架构（照明、排烟、水路与能耗）',
      },
    ],
  },
  caravan_yacht: {
    stageLabel: {
      es: 'Aligeramiento · Entorno marino extremo',
      en: 'Lightweighting · Extreme marine environments',
      zh: '极致轻量化 · 极端海洋环境',
    },
    explanation: {
      es: 'I+D orientada a movilidad de alta gama: reducción extrema de masa mediante composites/titanio, sistemas de drenaje compensado frente a escora en navegación y electrónica ultra-estanca 12 V / 24 V DC.',
      en: 'R&D for high-end mobility: extreme mass reduction via composites/titanium, heel-compensated marine drainage, and ultra-sealed 12 V / 24 V DC electronics.',
      zh: '高端移动空间研发：复合材料/钛合金极致减重、航行横倾补偿排水系统及高防护 12 V / 24 V 直流电控。',
    },
    focusAreas: [
      {
        es: 'Recirculación eficiente y ahorro de agua dulce en travesías y autocaravanas',
        en: 'Efficient water-saving flow management for extended off-grid and marine autonomy',
        zh: '房车离网与远洋航行场景下的高效节水循环方案',
      },
      {
        es: 'Bloqueo inercial automático de puerta en marcha o con oleaje',
        en: 'Automatic inertial door latching during transit or rough sea states',
        zh: '行车与风浪工况下的门体自动惯性锁止机构',
      },
    ],
  },
  bath: {
    stageLabel: {
      es: 'Fase 1 · Lavabos múltiples y uso intensivo',
      en: 'Phase 1 · Multi-basin & high-cycle use',
      zh: '一期研发 · 多联盆与高频商业场景',
    },
    explanation: {
      es: 'Innovación para la Fase 1 de baño: arquitectura escalable de encimera con lavabo único y configuraciones doble, triple o cuádruple para hoteles, salas de eventos y espacios públicos, con activación sin contacto y mantenimiento ultrarrápido.',
      en: 'Phase 1 bathroom innovation: scalable single, double, triple, and quadruple basin countertops for hotels, event halls, and public spaces with touchless controls and rapid servicing.',
      zh: '卫浴一期创新：面向住宅及酒店、宴会厅、公共空间的单/双/三/四联盆可扩展台面，融合无接触感应与快速维护架构。',
    },
    focusAreas: [
      {
        es: 'Accionamiento gestual/radar oculto bajo piedra para espacios públicos de alta ocupación',
        en: 'Under-stone radar/gesture activation for high-occupancy public washrooms',
        zh: '高人流公共空间石材下隐藏雷达/手势无接触感应',
      },
      {
        es: 'Módulos sanitarios intercambiables con higienización automática entre ciclos',
        en: 'Swappable service cartridges with automated sanitization between high-traffic cycles',
        zh: '模块化快换阀芯与高频使用间隙自动抑菌方案',
      },
    ],
  },
  full_bath: {
    stageLabel: {
      es: 'Fase 2 · Baño completo diseño iCLOM',
      en: 'Phase 2 · Complete iCLOM bathroom ecosystem',
      zh: '二期研发 · iCLOM 全套卫浴生态',
    },
    explanation: {
      es: 'I+D integral para la Fase 2 de baño completo: diseño industrial y soluciones técnicas propias para sanitarios, ducha arquitectónica, bañera, lámparas e iluminación y mobiliario de baño bajo una sola identidad formal.',
      en: 'End-to-end R&D for Phase 2 complete bathrooms: proprietary industrial design and engineering for sanitaryware, architectural showers, bathtubs, lighting fixtures, and bath furniture.',
      zh: '卫浴二期整体研发：围绕统一设计语言开展陶瓷洁具、建筑淋浴、浴缸、防水灯具及浴室家具的原创结构与工艺预研。',
    },
    focusAreas: [
      {
        es: 'Drenajes invisibles en ducha/bañera e integración térmica y acústica de mobiliario',
        en: 'Invisible shower/tub drains and thermal/acoustic integration across bath cabinetry',
        zh: '淋浴与浴缸隐藏式排水及浴室柜防潮隔音集成',
      },
      {
        es: 'Lámparas arquitectónicas resistentes a humedad (IP44/IP65) y espejos inteligentes',
        en: 'Moisture-rated architectural lamps (IP44/IP65) and technical anti-fog mirrors',
        zh: 'IP44/IP65 防水建筑灯具与除雾功能镜系统',
      },
    ],
  },
};

export const RD_SECTIONS: RdSectionDetail[] = [
  ...ENGINEERING_SECTIONS.map((sec) => {
    const rd = RD_DETAILS_BY_PRODUCT[sec.id];
    return {
      id: sec.id as RdProductSectionId,
      code: sec.code,
      name: sec.name,
      categoryLabel: sec.categoryLabel,
      stageLabel: rd.stageLabel,
      explanation: rd.explanation,
      focusAreas: rd.focusAreas,
      ipRule: {
        es: 'Reservado bajo confidencialidad estricta · Protección mediante patente o modelo de utilidad a nombre del titular antes de liberar a fabricación.',
        en: 'Strictly confidential · Patent or utility model protection in the owner’s name prior to manufacturing release.',
        zh: '严格保密研发项 · 释放至生产前须以发明人名义完成专利或实用新型保护。',
      },
    };
  }),
  {
    id: 'ideas_hub',
    code: '12',
    name: 'Hub de Ideas',
    categoryLabel: {
      es: 'Innovación Abierta · Nuevas Implementaciones',
      en: 'Open Innovation · Future Implementations',
      zh: '创意孵化中心 · 未来新方向',
    },
    stageLabel: {
      es: 'Puerta abierta · Conceptos y próximas verticales',
      en: 'Open pipeline · Exploratory concepts & future verticals',
      zh: '开放入口 · 概念孵化与未来新业务',
    },
    explanation: {
      es: 'Espacio vivo y permanente de I+D con la puerta abierta a nuevas implementaciones, ideas emergentes, conceptos pre-patente y futuras extensiones del ecosistema iCLOM (iCLOM Living — villas, apartamentos y urbanizaciones —, hospitalidad, hoteles o nuevas categorías de producto).',
      en: 'Living R&D workspace keeping the door open to new implementations, early-stage inventions, pre-patent concepts, and future iCLOM ecosystem extensions (iCLOM Living residences, hospitality, hotels, and new product verticals).',
      zh: '持续开放的创新孵化专区，用于记录和培育新功能构想、专利前概念及 iCLOM 生态的未来延伸方向（如 iCLOM Living 别墅公寓社区、酒店项目及全新产品品类）。',
    },
    focusAreas: [
      {
        es: 'Nuevas implementaciones transversales y funciones todavía no asignadas a una línea cerrada',
        en: 'Cross-cutting implementations and new features not yet assigned to a locked product line',
        zh: '尚未归属固定产品线的跨领域新功能与架构构想',
      },
      {
        es: 'Horizonte arquitectónico e industrial: iCLOM Living (villas, apartamentos, urbanizaciones), hoteles y nuevas verticales futuras',
        en: 'Architectural & industrial horizon: iCLOM Living (villas, apartments, developments), hotels, and future verticals',
        zh: '建筑与产业远景：iCLOM Living（别墅、公寓、社区）、酒店空间及未来新领域',
      },
    ],
    ipRule: {
      es: 'Acceso exclusivo del titular y colaboradores autorizados archivo por archivo · Semillero pre-patente.',
      en: 'Exclusive owner access plus per-file authorized collaborators · Pre-patent incubator.',
      zh: '仅限所有者及单文件授权人员访问 · 专利前创意孵化库。',
    },
  },
];

export const RD_SELECTOR_ITEMS: ProductSectionItem<RdProductSectionId>[] = [
  ...ENGINEERING_SECTIONS.map((sec) => ({
    id: sec.id as RdProductSectionId,
    code: sec.code,
    family: sec.family,
    name: sec.name,
    shortLabel: sec.shortLabel,
    subtitle: sec.categoryLabel,
  })),
  {
    id: 'ideas_hub',
    code: '12',
    family: 'ideas',
    name: 'Hub de Ideas',
    shortLabel: 'Hub de Ideas',
    subtitle: {
      es: 'Nuevas implementaciones · Futuro',
      en: 'New concepts · Open roadmap',
      zh: '新构想 · 开放孵化',
    },
  },
];

export function getRdSection(id: RdProductSectionId): RdSectionDetail {
  return RD_SECTIONS.find((s) => s.id === id) ?? RD_SECTIONS[0];
}
