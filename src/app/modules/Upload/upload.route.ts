import express from "express"
import { UploadControllers } from "./upload.controller"
// import { upload } from "../../../helpers/fileUploader"
import { upload, uploadSingle } from "../../utils/multer"

const router = express.Router()

router.post(
  "/multiple/images",
  upload.array("images", 20),
  UploadControllers.uploadImages
)

router.post("/single/image", uploadSingle, UploadControllers.uploadSingleImage)

export const UploadRoutes = router
