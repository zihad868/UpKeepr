import jwt, { JwtPayload, Secret, SignOptions } from "jsonwebtoken";

const generateToken = (payload: any, secret: string, expiresIn: string) => {
  const options: SignOptions = { expiresIn };

  return jwt.sign(payload, secret as Secret, options);
};

const verifyToken = (token: string, secret: string) => {
  return jwt.verify(token, secret as Secret) as JwtPayload;
};

export const jwtHelpers = {
  generateToken,
  verifyToken,
};
