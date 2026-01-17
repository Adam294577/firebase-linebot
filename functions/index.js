/**
 * Firebase Cloud Functions with Express and LINE Bot SDK
 */

import "dotenv/config";
import express from "express";
import {setGlobalOptions} from "firebase-functions";
import {onRequest} from "firebase-functions/v2/https";
import logger from "firebase-functions/logger";
import {messagingApi, middleware} from "@line/bot-sdk";

// LINE Bot 設定
const lineConfig = {
  channelSecret: process.env.LINE_CHANNEL_SECRET || "",
};

// Express 應用程式
const app = express();

// 解析 JSON body
app.use(express.json());

// LINE Bot 客戶端（使用新的 MessagingApiClient）
const client = new messagingApi.MessagingApiClient({
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || "",
});

// LINE Webhook 驗證中間件
const lineMiddleware = middleware(lineConfig);

/**
 * LINE Webhook 路由
 * POST /api/line/webhook
 */
app.post("/api/line/webhook", lineMiddleware, async (req, res) => {
  try {
    const events = req.body.events;
    
    // 驗證 events 是否存在且為陣列
    if (!events || !Array.isArray(events)) {
      logger.warn("收到無效的 webhook 請求: events 不是陣列");
      return res.status(400).send("Bad Request: events is required");
    }
    
    // 處理所有事件
    const promises = events.map(async (event) => {
      try {
        // 處理訊息事件
        if (event.type === "message") {
          await handleMessage(event);
        }
        
        // 可以在此擴充其他事件類型
        // else if (event.type === "follow") {
        //   await handleFollow(event);
        // }
        // else if (event.type === "unfollow") {
        //   await handleUnfollow(event);
        // }
      } catch (err) {
        logger.error("處理事件時發生錯誤:", err);
      }
    });

    await Promise.all(promises);
    
    // LINE 要求回傳 200 OK
    res.status(200).send("OK");
  } catch (err) {
    logger.error("Webhook 處理錯誤:", err);
    res.status(500).send("Internal Server Error");
  }
});

/**
 * 處理訊息事件
 */
async function handleMessage(event) {
  const message = event.message;
  
  // 文字訊息處理
  if (message.type === "text") {
    const replyToken = event.replyToken;
    const userMessage = message.text;
    
    logger.info(`收到訊息: ${userMessage} (來自: ${event.source.userId})`);
    
    // 回覆訊息範例（使用新的 API 格式）
    await client.replyMessage({
      replyToken: replyToken,
      messages: [
        {
          type: "text",
          text: `你說: ${userMessage}`,
        },
      ],
    });
  }
  
  // 可以在這裡擴充處理其他訊息類型
  // else if (message.type === "image") {
  //   // 處理圖片訊息
  // }
  // else if (message.type === "sticker") {
  //   // 處理貼圖訊息
  // }
}

/**
 * 根路由 - 健康檢查
 */
app.get("/", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "LINE Bot Webhook API is running",
  });
});

// 設定全域選項
setGlobalOptions({ maxInstances: 10 });

// 將 Express app 匯出為 Firebase Cloud Function
export const api = onRequest(
    { 
        region: "asia-east1",  //設定地理位置為台灣
        cors: false,  //true 讓前端瀏覽器可以呼叫請寫 
        minInstances: 0 
     },
  app
);
