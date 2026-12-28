import { chromium, firefox, webkit } from 'playwright'
export async function launch(engine = 'chrome') {
  return engine === 'chrome'
    ? chromium.launch({ channel: 'chrome' })
    : engine === 'firefox'
      ? firefox.launch()
      : webkit.launch()
}
