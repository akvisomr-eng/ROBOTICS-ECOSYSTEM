import { validateAssembly, generateBom, bomToCsv } from "@robotics/robot-builder";
import { buildSeedCatalog } from "@robotics/parts-catalog";
import type { Assembly } from "@robotics/shared-types";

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
  const catalog = buildSeedCatalog();
  const assembly = demoAssembly();
  const validation = validateAssembly(assembly, catalog);
  const bom = generateBom(assembly, catalog);
  const csv = bomToCsv(bom);

  return (
    <>
      <h1>Assembly &amp; BOM</h1>
      <p className="lead">
        The Bill of Materials is generated strictly from assembly + catalog data. Missing prices
        are never invented — the total stays null and the caveats say why.
      </p>

      <div className="grid">
        <div className="card">
          <span className={"badge " + (validation.valid ? "ok" : "err")}>
            {validation.valid ? "valid" : "invalid"}
          </span>
          <h3>Assembly: {assembly.name}</h3>
          <p>
            {assembly.components.length} components · {assembly.joints.length} joints ·{" "}
            {assembly.nets.length} electrical nets · revision {assembly.revision}
          </p>
        </div>
        <div className="card">
          <span className="badge mute">{bom.lines.length} BOM lines</span>
          <h3>
            Total:{" "}
            {bom.totalPrice
              ? `${bom.totalPrice.amount.toFixed(2)} ${bom.totalPrice.currency}`
              : "not available"}
          </h3>
          <p>{bom.caveats.length ? bom.caveats.join(" · ") : "All lines priced."}</p>
        </div>
      </div>

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>Validation report</h2>
      <table>
        <thead>
          <tr>
            <th style={{ width: "10%" }}>Severity</th>
            <th style={{ width: "24%" }}>Code</th>
            <th>Message</th>
          </tr>
        </thead>
        <tbody>
          {validation.issues.length === 0 ? (
            <tr>
              <td colSpan={3} className="muted">
                No issues found.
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

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>Bill of Materials</h2>
      <table>
        <thead>
          <tr>
            <th>Qty</th>
            <th>Part number</th>
            <th>Manufacturer</th>
            <th>Description</th>
            <th>Unit price</th>
            <th>Line total</th>
            <th>Availability provenance</th>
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

      <h2 style={{ marginTop: "1.75rem", fontSize: "1.1rem" }}>Procurement CSV</h2>
      <pre>{csv}</pre>
    </>
  );
}
