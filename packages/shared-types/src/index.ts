/**
 * ROBOTICS ECOSYSTEM — shared domain types.
 *
 * Single source of truth for cross-package contracts. Keep this package
 * dependency-free so every app, worker and connector can import it.
 */

// ---------------------------------------------------------------------------
// Identity, organizations, entitlements
// ---------------------------------------------------------------------------

export type PlatformRole =
  | "guest"
  | "student"
  | "individual"
  | "teacher"
  | "institution_admin"
  | "engineer"
  | "researcher"
  | "developer"
  | "industry_user"
  | "enterprise_admin"
  | "platform_admin";

export type ProductLine = "edu_simulator" | "advanced_rnd_lab" | "ecosystem_portal";

export type CommercialTier =
  | "free_education"
  | "individual_pro"
  | "professional"
  | "institution"
  | "research_lab"
  | "enterprise"
  | "developer_api"
  | "compute_credits";

export interface Organization {
  id: string;
  name: string;
  tier: CommercialTier;
  createdAt: string;
}

export interface Membership {
  orgId: string;
  userId: string;
  role: PlatformRole;
  grantedAt: string;
}

// ---------------------------------------------------------------------------
// Feature status (quality gates)
// ---------------------------------------------------------------------------

export type FeatureStatus =
  | "planned"
  | "in_development"
  | "implemented"
  | "tested"
  | "verified"
  | "production_ready";

// ---------------------------------------------------------------------------
// Parts universe
// ---------------------------------------------------------------------------

/**
 * Data provenance for any technical attribute. Never present estimated or
 * unknown values as verified manufacturer data.
 */
export type ProvenanceStatus =
  | "verified"
  | "manufacturer_supplied"
  | "distributor_supplied"
  | "community_contributed"
  | "estimated"
  | "unknown";

export type LifecycleStatus =
  | "active"
  | "not_recommended_for_new_designs"
  | "obsolete"
  | "preview"
  | "unknown";

/** Top-level catalog categories (30 required groups). */
export const PART_CATEGORIES = [
  "mechanical_frames",
  "transmission",
  "fasteners",
  "motors",
  "actuators",
  "motor_controllers",
  "compute",
  "dev_boards",
  "passives_semiconductors",
  "pcb_interconnect",
  "inertial_sensors",
  "position_sensors",
  "rangefinders",
  "cameras",
  "force_environment_sensors",
  "power_systems",
  "communication",
  "mobility",
  "pneumatics",
  "hydraulics",
  "end_effectors",
  "industrial_robotics",
  "humanoid_components",
  "quadruped_components",
  "aerial_underwater",
  "soft_robotics",
  "manufacturing_equipment",
  "safety_systems",
  "lab_instruments",
  "maintenance_tools",
] as const;

export type PartCategory = (typeof PART_CATEGORIES)[number];

export interface ElectricalLimits {
  /** Operating voltage range, volts. */
  voltageMin?: number;
  voltageMax?: number;
  /** Maximum continuous current, amperes. */
  currentMaxContinuous?: number;
  /** Maximum peak current, amperes. */
  currentMaxPeak?: number;
  /** Maximum power dissipation / consumption, watts. */
  powerMax?: number;
  /** Logic levels the device accepts, volts. */
  logicLevels?: number[];
  supportedProtocols?: string[];
}

export interface MechanicalLimits {
  /** Maximum torque, newton-meters. */
  torqueMax?: number;
  /** Rated torque, newton-meters. */
  torqueRated?: number;
  /** Speed at rated load, rpm. */
  rpmRated?: number;
  /** Maximum speed, rpm. */
  rpmMax?: number;
  /** Payload capacity, kilograms. */
  payloadMax?: number;
  /** Mass in kilograms. */
  massKg?: number;
  /** Bounding dimensions in millimetres. */
  dimensionsMm?: { length: number; width: number; height: number };
  /** Shaft diameter in millimetres. */
  shaftDiameterMm?: number;
  mountingPattern?: string;
}

export interface OperatingConditions {
  temperatureMinC?: number;
  temperatureMaxC?: number;
  ingressProtection?: string;
  humidityMaxPct?: number;
}

export interface ComponentMetadata {
  manufacturer: string;
  manufacturerPartNumber: string;
  category: PartCategory;
  subcategory?: string;
  datasheetUrl?: string;
  cadAssetUrl?: string;
  wiringDocUrl?: string;
  driverSdkUrls?: string[];
  connectorPinout?: string;
  lifecycleStatus: LifecycleStatus;
  safetyClassification?: string;
  calibrationRequired?: boolean;
  license?: string;
  countryOfOrigin?: string;
  distributors?: string[];
  /** Indicative unit price when known. Never invent prices. */
  priceIndicative?: { amount: number; currency: string; source: string };
}

export interface ComponentRevision {
  revision: string;
  changedAt: string;
  note: string;
}

export interface Component {
  /** Stable unique component identifier, e.g. "rc:comp:01H...". */
  id: string;
  name: string;
  metadata: ComponentMetadata;
  electrical?: ElectricalLimits;
  mechanical?: MechanicalLimits;
  operatingConditions?: OperatingConditions;
  /** Provenance per technical block. */
  provenance: {
    electrical: ProvenanceStatus;
    mechanical: ProvenanceStatus;
    availability: ProvenanceStatus;
  };
  /** URLs to verification evidence (datasheet pages, API responses). */
  verifiedSources?: string[];
  lastVerifiedAt?: string;
  revisionHistory: ComponentRevision[];
}

// ---------------------------------------------------------------------------
// Compatibility engine
// ---------------------------------------------------------------------------

export type CompatibilityStatus =
  | "compatible"
  | "compatible_with_conditions"
  | "warning"
  | "incompatible"
  | "unknown_not_verified";

/** Severity ordering used for aggregation: worst status wins. */
export const COMPATIBILITY_SEVERITY: Record<CompatibilityStatus, number> = {
  incompatible: 0,
  warning: 1,
  compatible_with_conditions: 2,
  unknown_not_verified: 3,
  compatible: 4,
};

export interface CompatibilityFinding {
  /** Rule that produced this finding, e.g. "voltage_window". */
  ruleId: string;
  status: CompatibilityStatus;
  /** Human-readable cause. */
  explanation: string;
  /** Actionable remediation. */
  recommendation: string;
  /** Inputs actually used, for auditability. */
  inputs: Record<string, string | number | boolean | null | string[] | number[]>;
  /** Component ids involved. */
  componentIds: string[];
}

export interface CompatibilityReport {
  subject: string;
  generatedAt: string;
  overallStatus: CompatibilityStatus;
  findings: CompatibilityFinding[];
}

// ---------------------------------------------------------------------------
// Robot builder: assembly, wiring, BOM
// ---------------------------------------------------------------------------

export type ConnectionKind = "rigid" | "flexible" | "revolute" | "prismatic" | "continuous";

export interface PlacedComponent {
  instanceId: string;
  componentId: string;
  positionMm: { x: number; y: number; z: number };
  rotationDeg: { roll: number; pitch: number; yaw: number };
}

export interface MechanicalJoint {
  id: string;
  kind: ConnectionKind;
  parentInstanceId: string;
  childInstanceId: string;
  /** Axis in parent frame for movable joints. */
  axis?: { x: number; y: number; z: number };
  limitsDeg?: { min: number; max: number };
}

export interface ElectricalNet {
  id: string;
  name: string;
  /** Instance ids connected to this net. */
  memberInstanceIds: string[];
  /** Nominal net voltage, volts (null when unknown). */
  nominalVoltageV: number | null;
}

export interface Assembly {
  id: string;
  name: string;
  robotType: string;
  components: PlacedComponent[];
  joints: MechanicalJoint[];
  nets: ElectricalNet[];
  revision: number;
}

export interface BomLine {
  componentId: string;
  name: string;
  manufacturer: string;
  manufacturerPartNumber: string;
  quantity: number;
  unitPrice: { amount: number; currency: string; source: string } | null;
  lineTotal: { amount: number; currency: string } | null;
  provenance: ProvenanceStatus;
}

export interface BillOfMaterials {
  assemblyId: string;
  generatedAt: string;
  lines: BomLine[];
  /** Only summed when every line has a known price. */
  totalPrice: { amount: number; currency: string } | null;
  /** Notes about missing prices / estimated lines. */
  caveats: string[];
}

export interface AssemblyIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  componentIds?: string[];
}

export interface AssemblyValidation {
  valid: boolean;
  issues: AssemblyIssue[];
}

// ---------------------------------------------------------------------------
// Command library / workflows
// ---------------------------------------------------------------------------

export type LearningLevel = "L0" | "L1" | "L2" | "L3" | "L4" | "L5" | "L6" | "L7" | "L8";

export type CommandInterface =
  | "natural_language"
  | "visual_blocks"
  | "flowchart"
  | "python"
  | "cpp"
  | "micropython"
  | "ros2"
  | "api"
  | "code_editor";

export interface WorkflowParameter {
  name: string;
  type: "number" | "string" | "boolean" | "enum";
  default?: number | string | boolean;
  min?: number;
  max?: number;
  unit?: string;
  enumValues?: string[];
}

export interface WorkflowStep {
  id: string;
  action: string;
  params: Record<string, number | string | boolean>;
}

export interface SafetyConstraint {
  id: string;
  description: string;
  /** Steps this constraint applies to; empty means whole workflow. */
  stepIds: string[];
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  level: LearningLevel;
  objective: string;
  prerequisites: string[];
  inputs: WorkflowParameter[];
  steps: WorkflowStep[];
  expectedBehavior: string;
  safetyConstraints: SafetyConstraint[];
  validation: string[];
  testCases: string[];
  documentation: string;
  generatedCode?: { language: string; code: string }[];
}

export interface CompiledWorkflow {
  source: string;
  interface: CommandInterface;
  templateId: string;
  steps: WorkflowStep[];
  /** Steps rejected by the safety gate, with reasons. */
  rejectedSteps: { step: WorkflowStep; reason: string }[];
  assumptions: string[];
  approved: boolean;
}

// ---------------------------------------------------------------------------
// Telemetry & laboratory instruments
// ---------------------------------------------------------------------------

export type SignalOrigin = "simulated" | "measured" | "estimated" | "replayed";

export interface TelemetrySample {
  /** Unix epoch milliseconds. */
  t: number;
  /** Numeric value in the declared unit. */
  value: number;
  unit: string;
  origin: SignalOrigin;
  /** Quality flag from the producing source. */
  quality: "good" | "suspect" | "bad" | "stale";
}

export interface InstrumentReading {
  instrumentId: string;
  channel: string;
  sample: TelemetrySample;
  samplingRateHz: number;
  calibration: { calibrated: boolean; calibratedAt?: string; dueAt?: string };
}

export type InstrumentKind =
  | "oscilloscope"
  | "multimeter"
  | "logic_analyzer"
  | "signal_generator"
  | "programmable_power_supply"
  | "lcr_meter"
  | "wattmeter"
  | "digital_caliper"
  | "micrometer"
  | "torque_meter"
  | "tachometer"
  | "force_gauge"
  | "accelerometer"
  | "gyroscope"
  | "vibration_analyzer"
  | "pressure_gauge"
  | "joint_monitor"
  | "encoder_monitor"
  | "imu_monitor"
  | "lidar_visualizer"
  | "camera_monitor"
  | "can_bus_analyzer"
  | "network_latency_monitor";

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export interface AuditEvent {
  id: string;
  at: string;
  actorUserId: string | null;
  orgId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  /** Free-form, non-sensitive detail. */
  detail: Record<string, string | number | boolean | null>;
}
