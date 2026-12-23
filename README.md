# 重訓紀錄

手機用的重訓紀錄網頁：記錄每組重量與次數、組間休息倒數、訓練月曆、時間軸，以及訓練容量與預估最高肌力（1RM）折線圖。

- 純 HTML、CSS、JavaScript，沒有建置步驟，也沒有後端。需要 iOS 17.5 以上。
- 紀錄只存在使用者自己的瀏覽器，不會上傳。請定期到「設定與備份」匯出。
- iPhone 用 Safari 開啟，按「分享」→「加入主畫面」，之後沒有網路也能使用。

## 開發

```bash
node --test test/sync.test.mjs
```

改過檔案後，更新離線快取的版本號：

```bash
node test/version.mjs
```

字型 Barlow Condensed 採 SIL Open Font License 1.1，見 `fonts/OFL.txt`。
