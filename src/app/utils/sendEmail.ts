import nodemailer from "nodemailer";
export interface IUploadFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
  destination?: string;
  filename?: string;
  path?: string;
  stream?: NodeJS.ReadableStream;
}

export const sendEmail = async (
  subject: string,
  to: string,
  html: string,
  files?: IUploadFile[]
) => {
  const adminEmail = process.env.EMAIL_USER;
  const adminAppPassword = process.env.EMAIL_APP_PASSWORD;
  console.log("Creating transporter with config:", subject, to, html, files);
  try {
    console.log("Creating transporter with config:", {
      service: "gmail",
      auth: {
        user: adminEmail,
        pass: adminAppPassword,
      },
    });

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: adminEmail,
        pass: adminAppPassword,
      },
    });

    const mailOptions = {
      from: `"Rosen Vacations" <${adminEmail}>`,
      to,
      subject,
      text: html.replace(/<[^>]+>/g, ""),
      html,
      attachments: files?.map((file) => ({
        filename: file.originalname,
        content: file.buffer,
        contentType: file.mimetype,
      })),
    };

    console.log("Attempting to send email with options:", {
      ...mailOptions,
      html: "...", // Don't log full HTML
    });

    const info = await transporter.sendMail(mailOptions);
    console.log(`Email sent: ${info.messageId}`);
    return info.messageId;
  } catch (error) {
    console.error("Detailed email error:", error);
    throw new Error("Failed to send email. Please try again later.");
  }
};
