import { loadConfig } from './config.js'
import { createLogger } from './shared/logger.js'
import { createApp } from './app.js'

const config = loadConfig()
const logger = createLogger({ level: config.logLevel })

createApp({ config, logger }).listen(config.port, () => {
  logger.info(`API listening on port ${config.port}`)
})
