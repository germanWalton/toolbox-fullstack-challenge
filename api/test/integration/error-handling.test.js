import { expect } from 'chai'
import express from 'express'
import request from 'supertest'
import { asyncHandler } from '../../src/shared/http/async-handler.js'
import { createErrorHandler } from '../../src/shared/http/error-handler.js'

// A minimal app with the real shared HTTP pieces: no production route fails
// on purpose, so the failing handlers live here.
function createAppWith (handler) {
  const app = express()
  app.get('/fail', handler)
  app.use(createErrorHandler({ docsUrl: 'https://docs.test' }))
  return app
}

const internalServerError = { type: 'about:blank', title: 'Internal Server Error', status: 500 }

describe('error handling', () => {
  it('answers a rejected async handler with a 500 problem instead of hanging', async () => {
    const app = createAppWith(asyncHandler(async () => {
      throw new Error('connection string with a password')
    }))

    const response = await request(app).get('/fail')

    expect(response.status).to.equal(500)
    expect(response.headers['content-type']).to.equal('application/json; charset=utf-8')
    expect(response.body).to.deep.equal(internalServerError)
  })

  it('answers an unexpected synchronous error with a 500 problem without detail', async () => {
    const app = createAppWith(() => {
      throw new TypeError('Cannot read properties of undefined')
    })

    const response = await request(app).get('/fail')

    expect(response.status).to.equal(500)
    expect(response.body).to.deep.equal(internalServerError)
    expect(response.text).not.to.include('Cannot read properties')
  })
})
