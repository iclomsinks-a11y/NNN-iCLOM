import type { RdProductSectionId } from '@/data/vaultProductSections';

export interface RdImprovementSpec {
  labelEs: string;
  labelZh: string;
  valueEs: string;
  valueZh: string;
}

export interface RdImprovementHighlight {
  titleEs: string;
  titleZh: string;
  detailEs: string;
  detailZh: string;
}

export interface RdImprovement {
  id: string;
  productSection: RdProductSectionId;
  index: string;
  code: string;
  titleEs: string;
  titleZh: string;
  summaryEs: string;
  summaryZh: string;
  imagePath: string;
  imageAltEs: string;
  imageAltZh: string;
  imageCaptionEs: string;
  imageCaptionZh: string;
  stageEs: string;
  stageZh: string;
  highlights: RdImprovementHighlight[];
  specs: RdImprovementSpec[];
  ipNoteEs: string;
  ipNoteZh: string;
}

export const RD_IMPROVEMENTS: RdImprovement[] = [
  {
    id: 'internal-drive-motor',
    productSection: 'v2_0',
    index: '01',
    code: 'ID-01',
    titleEs: 'Motor de apertura y cierre interno',
    titleZh: '内置启闭驱动电机',
    summaryEs:
      'Sistema de apertura y cierre motorizado integrado en la cámara inferior de la propia puerta mediante un actuador lineal con eje helicoidal acoplado a un eje fijo externo anclado a la encimera, transformando el empuje axial interno en el giro preciso de la puerta sin mecanismos externos bajo el fregadero.',
    summaryZh:
      '集成于门体底部腔室的内置电动启闭系统：采用内置直线执行器配合螺旋轴，并与固定锚固在台面上的外部定轴耦合，将内部轴向推力转化为门体的精准旋转启闭，无需台面下方外置驱动机构。',
    imagePath: '/assets/aistudio/image_1893bf28.png',
    imageAltEs:
      'Sección técnica de la puerta iCLOM mostrando el actuador lineal interno con eje helicoidal acoplado al eje fijo externo anclado en la encimera.',
    imageAltZh:
      'iCLOM 门体剖视图，展示内置直线执行器与螺旋轴耦合至台面锚固外部定轴的精密结构。',
    imageCaptionEs:
      'Vista en sección de la cámara inferior de la puerta iCLOM: actuador lineal interno sobre soportes CNC, eje helicoidal y acoplamiento directo al eje fijo externo anclado en la encimera.',
    imageCaptionZh:
      'iCLOM 门体底部腔室剖视图：固定于 CNC 支架上的内置直线执行器、螺旋传动轴及锚固于台面的外部定轴耦合结构。',
    stageEs: 'I+D · Arquitectura Mecánica',
    stageZh: '研发 · 机械架构',
    highlights: [
      {
        titleEs: 'Actuador lineal interno + conversión helicoidal',
        titleZh: '内置直线执行器与螺旋转换机构',
        detailEs:
          'El actuador lineal alojado en el interior de la puerta desplaza su vástago sobre un eje helicoidal mecanizado, convirtiendo el movimiento lineal en par de giro controlado de apertura y cierre.',
        detailZh:
          '内置于门体内的直线执行器沿精密加工的螺旋轴做轴向推拉运动，将直线行程直接转化为平稳受控的旋转启闭扭矩。',
      },
      {
        titleEs: 'Acoplamiento a eje fijo externo anclado en la encimera',
        titleZh: '耦合至锚固在台面的外部定轴',
        detailEs:
          'Al quedar el eje externo rígidamente anclado a la encimera, es el propio conjunto de la puerta el que pivota con precisión alrededor del eje estacionario, eliminando motorizaciones externas bajo encimera.',
        detailZh:
          '由于外部转轴刚性固定于台面保持静止，门体组件自身绕定轴精准枢转，彻底省去台面下方的外置电机与连杆。',
      },
      {
        titleEs: 'Soportes CNC desmontables y mantenimiento rápido',
        titleZh: '可拆卸 CNC 支架与快速维护',
        detailEs:
          'El actuador lineal se fija mediante bridas CNC atornilladas dentro de la cámara sellada de la puerta, permitiendo inspección o sustitución completa en minutos sin desmontar la encimera.',
        detailZh:
          '直线执行器通过 CNC 加工螺栓支架安装于门体密封腔内，数分钟内即可完成检修或更换，完全不损伤台面。',
      },
      {
        titleEs: 'Cableado interno protegido y compacto',
        titleZh: '受保护的紧凑内部走线',
        detailEs:
          'El mazo eléctrico discurre canalizado y sujeto con bridas internas por encima del actuador, protegido frente a humedad y fatiga mecánica, reduciendo al mínimo el espacio requerido en mueble.',
        detailZh:
          '线束经内部线夹固定于执行器上方通道内，防潮且抗弯折疲劳，同时最大化释放下方橱柜可用空间。',
      },
    ],
    specs: [
      {
        labelEs: 'Principio motriz',
        labelZh: '驱动原理',
        valueEs: 'Actuador lineal interno con conversión de recorrido mediante eje helicoidal',
        valueZh: '内置直线执行器经螺旋轴实现直线—旋转转换',
      },
      {
        labelEs: 'Anclaje y punto de reacción',
        labelZh: '锚固与反作用点',
        valueEs: 'Eje fijo externo anclado rígidamente a la encimera',
        valueZh: '刚性锚固于台面的外部固定转轴',
      },
      {
        labelEs: 'Ubicación del conjunto',
        labelZh: '组件安装位置',
        valueEs: 'Cámara inferior interna de la puerta sobre soportes CNC desmontables',
        valueZh: '门体底部内部腔室（可拆卸 CNC 支架固定）',
      },
      {
        labelEs: 'Ventaja de integración',
        labelZh: '集成优势',
        valueEs: 'Cero motorización bajo encimera; mayor compacidad para cocina y futuras verticales',
        valueZh: '台面下零外置驱动机构，极度紧凑适配厨房及未来多场景',
      },
    ],
    ipNoteEs:
      'Mejora reservada para protección mediante Patente de Invención / Modelo de Utilidad 100 % a nombre del inventor antes de la liberación de planos CAD de producción.',
    ipNoteZh:
      '本项技术改进须在向工厂释放生产级 CAD 图纸前，100% 以发明人名义完成发明专利/实用新型申请。',
  },
];
