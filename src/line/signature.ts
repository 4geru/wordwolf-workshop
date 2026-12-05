import { createHmac, timingSafeEqual } from "node:crypto";

export const verifySignature = (body: string, signature: string | undefined, channelSecret: string): boolean => {

    // 署名が存在するかどうか検証
    if ( !signature ) {
        return false;
    }
    // 本文をハッシュ化
    const verificationSignature = createHmac("sha256", channelSecret).update(body).digest("base64");
    
    // 署名の長さを検証
    if ( signature.length !== verificationSignature.length ){
        return false;
    }

    // 署名を検証
    if ( !timingSafeEqual( Buffer.from(signature), Buffer.from(verificationSignature))){
        return false;
    }

    return true;
}