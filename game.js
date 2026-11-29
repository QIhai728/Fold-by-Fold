const startGame = require('./fold.js')
const canvas = wx.createCanvas()
const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
const menu = wx.getMenuButtonBoundingClientRect()
const safe = windowInfo.safeArea
const game = startGame(canvas, {
  width: windowInfo.windowWidth,
  height: windowInfo.windowHeight,
  ratio: windowInfo.pixelRatio,
  top: Math.max(safe ? safe.top : 0, menu.bottom + 4),
  bottom: safe ? Math.max(0, windowInfo.windowHeight - safe.bottom) : 0,
  read: () => wx.getStorageSync('foldByFoldFinished'),
  save: () => wx.setStorageSync('foldByFoldFinished', true)
})
function touch(handler) {
  return event => {
    const finger = event.changedTouches[0]
    if (finger) handler(finger.clientX, finger.clientY, finger.identifier)
  }
}
wx.onTouchStart(touch(game.down))
wx.onTouchMove(touch(game.move))
wx.onTouchEnd(touch(game.up))
wx.onTouchCancel(game.cancel)
wx.onHide(game.cancel)
