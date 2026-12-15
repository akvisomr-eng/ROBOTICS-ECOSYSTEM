"use client";

import { validateAssembly, generateBom, bomToCsv } from "@robotics/robot-builder";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import type { Assembly } from "@robotics/shared-types";
import { useI18n } from "@robotics/i18n/client";

/**
 * Reference assembly used by the demo page. In the full product this comes
 * from the Robot Builder studio; here it is a concrete, validatable model.
 */
function demoAssembly(): Assembly {
  return {
    id: "asm_demo_amr_base",
    name: "AMR Test Base (demo)",
    robotType: "wheeled_amr",
    revision: 3,
    components: [
      { instanceId: "mcu-1", componentId: "rc:comp:esp32-wroom-32", positionMm: { x: 0, y: 0, z: 12 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "sbc-1", componentId: "rc:comp:raspberry-pi-5", positionMm: { x: 0, y: -30, z: 18 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "drv-1", componentId: "rc:comp:tb6612fng-driver", positionMm: { x: 35, y: 0, z: 12 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "bat-1", componentId: "rc:comp:lipo-3s-5200", positionMm: { x: 0, y: 45, z: 8 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "motor-1", componentId: "rc:comp:nema17-42bygh", positionMm: { x: 70, y: 25, z: 15 }, rotationDeg: { roll: 0, pitch: 0, yaw: 90 } },
      { instanceId: "motor-2", componentId: "rc:comp:nema17-42bygh", positionMm: { x: 70, y: -25, z: 15 }, rotationDeg: { roll: 0, pitch: 0, yaw: 90 } },
      { instanceId: "tof-1", componentId: "rc:comp:vl53l0x-tof", positionMm: { x: 95, y: 0, z: 14 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
      { instanceId: "imu-1", componentId: "rc:comp:mpu6050-imu", positionMm: { x: 10, y: 0, z: 20 }, rotationDeg: { roll: 0, pitch: 0, yaw: 0 } },
    ],
    joints: [
      { id: "j-chassis-mcu", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "sbc-1" },
      { id: "j-chassis-drv", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "drv-1" },
      { id: "j-chassis-bat", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "bat-1" },
      { id: "j-drv-m1", kind: "continuous", parentInstanceId: "drv-1", childInstanceId: "motor-1", axis: { x: 0, y: 0, z: 1 } },
      { id: "j-drv-m2", kind: "continuous", parentInstanceId: "drv-1", childInstanceId: "motor-2", axis: { x: 0, y: 0, z: 1 } },
      { id: "j-chassis-tof", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "tof-1" },
      { id: "j-chassis-imu", kind: "rigid", parentInstanceId: "mcu-1", childInstanceId: "imu-1" },
    ],
    nets: [
      { id: "net-power", name: "POWER_11V1", memberInstanceIds: ["bat-1", "drv-1", "sbc-1"], nominalVoltageV: 11.1 },
      { id: "net-i2c", name: "I2C_BUS", memberInstanceIds: ["mcu-1", "tof-1", "imu-1"], nominalVoltageV: 3.3 },
      { id: "net-pwm", name: "PWM_MOTORS", memberInstanceIds: ["mcu-1", "drv-1"], nominalVoltageV: 3.3 },
    ],
  };
}

export default function AssemblyPage() {
  const { t } = useI18n();
  const catalog = buildSeedCatalog();
  const assembly = demoAssembly();
  const validation = validateAssembly(assembly, catalog);
  const bom = generateBom(assembly, catalog);
  const csv = bomToCsv(bom);

  return (
    <>
      <h1>{t("assembly.title")}</h1>
      <p className="lead">{t("assembly.lead")}</p>

      <div className="grid">
        <div className="card">
          <span className={"badge " + (validation.valid ? "ok" : "err")}>
            {validation.valid ? t("assembly.valid") : t("assembly.invalid")}
          </span>
          <h3>{t("assembly.heading", { name: assembly.name })}</h3>
          <p>
            {t("assembly.stats", {
              components: assembly.components.length,
              joints: assembly.joints.length,
              nets: assembly.nets.length,
              rev: assembly.revision,
            })}
          </p>
        </div>
        <div className="card">
          <span className="badge mute">{t("assembly.bomLines", { n: bom.lines.length })}</span>
          <h3>
            {t("assembly.total")}{" "}
            {bom.totalPrice
              ? `${bom.totalPrice.amount.toFixed(2)} ${bom.totalPrice.currency}`
              : t("assembly.notAvailable")}
          </h3>
          <p>{bom.caveats.length ? bom.caveats.join(" · ") : t("assembly.allPriced")}</p>
        </div>
      </div>

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>{t("assembly.validationTitle")}</h2>
      <table>
        <thead>
          <tr>
            <th style={{ width: "10%" }}>{t("assembly.thSeverity")}</th>
            <th style={{ width: "24%" }}>{t("assembly.thCode")}</th>
            <th>{t("assembly.thMessage")}</th>
          </tr>
        </thead>
        <tbody>
          {validation.issues.length === 0 ? (
            <tr>
              <td colSpan={3} className="muted">
                {t("assembly.noIssues")}
              </td>
            </tr>
          ) : (
            validation.issues.map((issue, i) => (
              <tr key={`${issue.code}-${i}`}>
                <td>
                  <span className={"badge " + (issue.severity === "error" ? "err" : "warn")}>
                    {issue.severity}
                  </span>
                </td>
                <td>
                  <code>{issue.code}</code>
                </td>
                <td>{issue.message}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>{t("assembly.bomTitle")}</h2>
      <table>
        <thead>
          <tr>
            <th>{t("assembly.thQty")}</th>
            <th>{t("assembly.thPartNumber")}</th>
            <th>{t("assembly.thManufacturer")}</th>
            <th>{t("assembly.thDescription")}</th>
            <th>{t("assembly.thUnitPrice")}</th>
            <th>{t("assembly.thLineTotal")}</th>
            <th>{t("assembly.thAvailProv")}</th>
          </tr>
        </thead>
        <tbody>
          {bom.lines.map((l) => (
            <tr key={l.componentId}>
              <td>{l.quantity}</td>
              <td>
                <code>{l.manufacturerPartNumber}</code>
              </td>
              <td>{l.manufacturer}</td>
              <td>{l.name}</td>
              <td>{l.unitPrice ? `${l.unitPrice.amount.toFixed(2)} ${l.unitPrice.currency}` : "—"}</td>
              <td>{l.lineTotal ? `${l.lineTotal.amount.toFixed(2)} ${l.lineTotal.currency}` : "—"}</td>
              <td>
                <span className={"badge " + (l.provenance === "unknown" ? "mute" : "")}>
                  {l.provenance.replace(/_/g, " ")}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>{t("assembly.csvTitle")}</h2>
      <pre>{csv}</pre>
    </>
  );
}
