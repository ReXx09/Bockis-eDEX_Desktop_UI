import { connect } from "./client.mjs";
try {
  const api = connect(process.env.BOCKIS_PLUGIN_TOKEN);
  const [info, panels, themes, sensors] = await Promise.all([
    api.info(), api.panels(), api.themes(), api.hardware()
  ]);
  console.log({ version: info.version, panels: panels.map(p => p.label), theme: themes.active, sensors: sensors.state });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
