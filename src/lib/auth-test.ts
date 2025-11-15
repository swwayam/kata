// Simple test to verify NextAuth.js types are working
import { NextAuthOptions } from "next-auth"
import { JWT } from "next-auth/jwt"
import { Session, User } from "next-auth"

// This file is just to test that our types are properly configured
// It will be removed after verification

const testConfig: NextAuthOptions = {
    providers: [],
    session: {
        strategy: "jwt",
    },
    callbacks: {
        jwt: async ({ token, user }: { token: JWT; user?: User }) => {
            if (user) {
                token.id = user.id
                token.isGuest = user.isGuest || false
            }
            return token
        },
        session: async ({ session, token }: { session: Session; token: JWT }) => {
            if (token) {
                session.user.id = token.id as string
                session.user.isGuest = token.isGuest as boolean
            }
            return session
        },
    },
}

export default testConfig