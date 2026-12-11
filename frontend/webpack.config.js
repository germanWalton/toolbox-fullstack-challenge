const path = require('path')
const HtmlWebpackPlugin = require('html-webpack-plugin')

module.exports = {
  entry: './src/index.jsx',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].[contenthash].js',
    clean: true
  },
  resolve: {
    extensions: ['.js', '.jsx']
  },
  module: {
    rules: [
      { test: /\.jsx?$/, exclude: /node_modules/, use: 'babel-loader' },
      { test: /\.css$/, use: ['style-loader', 'css-loader'] }
    ]
  },
  plugins: [
    new HtmlWebpackPlugin({ template: './public/index.html' })
  ],
  // Bootstrap's stylesheet alone is about 230 KiB, close to webpack's default
  // 244 KiB warning. The limit is raised, not turned off, so real growth still warns.
  performance: {
    maxAssetSize: 512 * 1024,
    maxEntrypointSize: 512 * 1024
  },
  devServer: {
    port: 8080,
    // Same origin as the page: no CORS and no API URL to configure
    proxy: {
      '/files': 'http://localhost:3000'
    }
  }
}
