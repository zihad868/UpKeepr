import jwt, { JwtPayload, Secret, SignOptions } from 'jsonwebtoken';

const generateToken = (payload: string | object, secret: Secret, expiresIn: string): string => {
    const options: SignOptions = {
        expiresIn,
        algorithm: 'HS256'
    };
    
    const token = jwt.sign(payload, secret, options);
    return token;
};

const verifyToken = (token: string, secret: Secret): JwtPayload => {
    return jwt.verify(token, secret) as JwtPayload;
}

export const jwtHelpers = {
    generateToken,
    verifyToken
}