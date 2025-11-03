export const helpCenter = (userName: string, title: string, report: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Help Center Request</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      background-color: #f5f6fa;
      margin: 0;
      padding: 0;
    }
    .container {
      max-width: 600px;
      margin: 40px auto;
      background-color: #fff;
      padding: 30px;
      border-radius: 10px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }
    h1 {
      color: #2f3640;
      font-size: 24px;
      margin-bottom: 20px;
    }
    p {
      color: #353b48;
      font-size: 16px;
      line-height: 1.5;
    }
    .details {
      margin-top: 20px;
      padding: 15px;
      background-color: #f1f2f6;
      border-radius: 8px;
    }
    .details p {
      margin: 5px 0;
    }
    .footer {
      margin-top: 30px;
      font-size: 12px;
      color: #718093;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>New Help Center Request</h1>
    <p>A new help request has been submitted by <strong>${userName}</strong>.</p>
    
    <div class="details">
      <p><strong>Title:</strong> ${title}</p>
      <p><strong>Reporter:</strong> ${report}</p>
    </div>

    <p>Please review and take the necessary action.</p>

    <div class="footer">
      &copy; ${new Date().getFullYear()} Your Company. All rights reserved.
    </div>
  </div>
</body>
</html>
`;
