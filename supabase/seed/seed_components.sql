-- Seed: public component rows matching packages/parts-catalog/src/index.ts.
-- Provenance mirrors the TypeScript seed so the catalog and DB agree.
-- Idempotent: conflict-target updates keep re-seeding safe.

insert into public.components
  (id, name, manufacturer, part_number, category, subcategory, lifecycle_status,
   provenance, electrical, mechanical, metadata, visibility, revision)
values
('rc:comp:esp32-wroom-32', 'ESP32-WROOM-32 Module', 'Espressif Systems', 'ESP32-WROOM-32E',
 'dev_boards', 'WiFi/BT SoC module', 'active',
 '{"electrical":"manufacturer_supplied","mechanical":"manufacturer_supplied","availability":"distributor_supplied"}',
 '{"voltageMin":3.0,"voltageMax":3.6,"currentMaxContinuous":0.5,"logicLevels":[3.3],"supportedProtocols":["wifi","bluetooth","uart","i2c","spi"]}',
 '{"massKg":0.009,"dimensionsMm":{"length":18,"width":25.5,"height":3.1}}',
 '{"datasheetUrl":"https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32e_esp32-wroom-32ue_datasheet_en.pdf"}',
 'public', 1),

('rc:comp:nema17-42bygh', 'NEMA 17 Bipolar Stepper (42BYGH family)', 'Various (42BYGH standard frame)', '42BYGH47',
 'motors', 'stepper', 'active',
 '{"electrical":"community_contributed","mechanical":"estimated","availability":"unknown"}',
 '{"voltageMin":12,"voltageMax":24,"currentMaxContinuous":1.5,"supportedProtocols":["step_dir"]}',
 '{"torqueRated":0.45,"torqueMax":0.55,"rpmMax":1500,"massKg":0.35,"shaftDiameterMm":5}',
 '{}',
 'public', 1),

('rc:comp:mg996r-servo', 'MG996R Metal-Gear Servo', 'TowerPro (and clones)', 'MG996R',
 'actuators', 'hobby servo', 'active',
 '{"electrical":"community_contributed","mechanical":"community_contributed","availability":"distributor_supplied"}',
 '{"voltageMin":4.8,"voltageMax":7.2,"currentMaxPeak":2.5,"supportedProtocols":["pwm_servo"]}',
 '{"torqueRated":1.1,"torqueMax":1.3,"rpmMax":130,"massKg":0.055}',
 '{}',
 'public', 1),

('rc:comp:tb6600-driver', 'TB6600 Stepper Driver', 'Toshiba (module vendors)', 'TB6600',
 'motor_controllers', 'stepper driver', 'active',
 '{"electrical":"community_contributed","mechanical":"community_contributed","availability":"distributor_supplied"}',
 '{"voltageMin":9,"voltageMax":42,"currentMaxContinuous":3.0,"currentMaxPeak":4.0,"supportedProtocols":["step_dir"]}',
 '{"massKg":0.12}',
 '{}',
 'public', 1),

('rc:comp:608zz-bearing', '608ZZ Deep Groove Ball Bearing', 'SKF / generic', '608ZZ',
 'transmission', 'ball bearing', 'active',
 '{"electrical":"unknown","mechanical":"manufacturer_supplied","availability":"distributor_supplied"}',
 null,
 '{"massKg":0.012,"dimensionsMm":{"length":8,"width":22,"height":7},"shaftDiameterMm":8}',
 '{}',
 'public', 1),

('rc:comp:lipo-3s-5200', 'LiPo 3S 5200 mAh Battery Pack', 'Generic (Turnigy-class)', '3S-5200',
 'power_systems', 'battery pack', 'active',
 '{"electrical":"estimated","mechanical":"community_contributed","availability":"distributor_supplied"}',
 '{"voltageMin":9.0,"voltageMax":12.6,"currentMaxContinuous":10,"powerMax":120}',
 '{"massKg":0.42}',
 '{}',
 'public', 1),

('rc:comp:vl53l0x-tof', 'VL53L0X Time-of-Flight Rangefinder', 'STMicroelectronics', 'VL53L0X',
 'rangefinders', 'ToF laser', 'active',
 '{"electrical":"manufacturer_supplied","mechanical":"manufacturer_supplied","availability":"distributor_supplied"}',
 '{"voltageMin":2.6,"voltageMax":5.5,"logicLevels":[1.8,3.3],"supportedProtocols":["i2c"],"currentMaxContinuous":0.02}',
 '{"massKg":0.004}',
 '{"datasheetUrl":"https://www.st.com/resource/en/datasheet/vl53l0x.pdf","lastVerifiedAt":"2026-12-15T00:00:00.000Z"}',
 'public', 1),

('rc:comp:mpu6050-imu', 'MPU-6050 6-axis IMU', 'InvenSense / TDK', 'MPU-6050',
 'inertial_sensors', 'IMU', 'not_recommended_for_new_designs',
 '{"electrical":"manufacturer_supplied","mechanical":"manufacturer_supplied","availability":"distributor_supplied"}',
 '{"voltageMin":2.375,"voltageMax":3.46,"logicLevels":[3.3],"supportedProtocols":["i2c"],"currentMaxContinuous":0.0039}',
 '{"massKg":0.003}',
 '{}',
 'public', 1),

('rc:comp:tb6612fng-driver', 'TB6612FNG Dual H-Bridge Motor Driver', 'Toshiba', 'TB6612FNG',
 'motor_controllers', 'DC motor driver', 'active',
 '{"electrical":"manufacturer_supplied","mechanical":"community_contributed","availability":"distributor_supplied"}',
 '{"voltageMin":4.5,"voltageMax":13.5,"currentMaxContinuous":1.2,"currentMaxPeak":3.2,"logicLevels":[3.3,5],"supportedProtocols":["pwm"]}',
 '{"massKg":0.01}',
 '{}',
 'public', 1),

('rc:comp:raspberry-pi-5', 'Raspberry Pi 5 Model B (8 GB)', 'Raspberry Pi Ltd', 'RPI5-8GB',
 'compute', 'single board computer', 'active',
 '{"electrical":"manufacturer_supplied","mechanical":"manufacturer_supplied","availability":"distributor_supplied"}',
 '{"voltageMin":5.0,"voltageMax":5.5,"currentMaxContinuous":5.0,"powerMax":25,"logicLevels":[3.3],"supportedProtocols":["usb","ethernet","uart","i2c","spi","pcie"]}',
 '{"massKg":0.05}',
 '{"datasheetUrl":"https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-datasheet.pdf"}',
 'public', 1)

on conflict (id) do update set
  name = excluded.name,
  manufacturer = excluded.manufacturer,
  part_number = excluded.part_number,
  category = excluded.category,
  subcategory = excluded.subcategory,
  lifecycle_status = excluded.lifecycle_status,
  provenance = excluded.provenance,
  electrical = excluded.electrical,
  mechanical = excluded.mechanical,
  metadata = excluded.metadata,
  visibility = excluded.visibility,
  revision = public.components.revision + 1,
  updated_at = now();
