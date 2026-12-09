'use client'

import { createClient } from '@/utils/supabase/client'
import { hasStoredSession } from '@/utils/sessionCheck'
import { User } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'

/** 닉네임 상태. unknown: 조회 실패(DB 중단·네트워크)라 닉네임이 있는지 모른다 */
export type NicknameStatus = 'loading' | 'set' | 'missing' | 'unknown'

/** signedOutUnknown: 로그인 정보를 못 가져왔지만 세션 쿠키가 남아 있다. 로그아웃이 아니라 장애일 수 있다 */
type AuthInfo = { user: User | null; nickname: string | null; nicknameStatus: NicknameStatus; signedOutUnknown?: boolean }

// 헤더의 여러 컴포넌트(계정 영역, 통계 아이콘, 설정 메뉴)와 닉네임 설정 창이 동시에 마운트되므로,
// 진행 중인 조회 하나를 같이 쓴다. 끝나면 비워서 다음 마운트는 새로 조회한다 (docs/specs/db-perf/optimizations.md 닉네임 조회)
let inflight: Promise<AuthInfo> | null = null

function fetchAuthInfo(supabase: ReturnType<typeof createClient>): Promise<AuthInfo> {
    if (!inflight) {
        inflight = (async (): Promise<AuthInfo> => {
            const { data: { user } } = await supabase.auth.getUser()
            // 세션이 정말 끝났으면 Supabase가 쿠키도 지운다. 남아 있으면 Auth 장애로 조회만 실패한 것으로 본다
            if (!user) return { user: null, nickname: null, nicknameStatus: 'missing', signedOutUnknown: hasStoredSession() }
            const { data: profile, error } = await supabase.from('profiles').select('nickname').eq('id', user.id).single()
            // 프로필이 없으면 .single()이 PGRST116을 준다. 그 밖의 오류는 닉네임 유무를 모른다
            if (error && error.code !== 'PGRST116') return { user, nickname: null, nicknameStatus: 'unknown' }
            const nickname = profile?.nickname ?? null
            return { user, nickname, nicknameStatus: nickname ? 'set' : 'missing' }
        })().finally(() => {
            inflight = null
        })
    }
    return inflight
}

// 닉네임을 저장하면 마운트된 훅들이 다시 조회하지 않고 새 닉네임을 보여 준다
const nicknameListeners = new Set<(nickname: string) => void>()

/** 닉네임 저장에 성공한 뒤 부른다 */
export function notifyNicknameSaved(nickname: string) {
    nicknameListeners.forEach((listener) => listener(nickname))
}

/** 로그인 유저와 닉네임. 헤더 계정 영역·통계 아이콘·설정 메뉴·닉네임 설정 창이 같이 쓴다 */
export function useAuthUser() {
    const supabase = useMemo(() => createClient(), [])
    const [user, setUser] = useState<User | null>(null)
    const [nickname, setNickname] = useState<string | null>(null)
    const [nicknameStatus, setNicknameStatus] = useState<NicknameStatus>('loading')
    const [isLoading, setIsLoading] = useState(true)
    const [signedOutUnknown, setSignedOutUnknown] = useState(false)

    useEffect(() => {
        let cancelled = false
        fetchAuthInfo(supabase).then((info) => {
            if (cancelled) return
            setUser(info.user)
            setNickname(info.nickname)
            setNicknameStatus(info.nicknameStatus)
            setSignedOutUnknown(info.signedOutUnknown ?? false)
            setIsLoading(false)
        })
        const onSaved = (saved: string) => {
            setNickname(saved)
            setNicknameStatus('set')
        }
        nicknameListeners.add(onSaved)
        return () => {
            cancelled = true
            nicknameListeners.delete(onSaved)
        }
    }, [supabase])

    const signOut = async () => {
        await supabase.auth.signOut()
        window.location.reload()
    }

    const displayName = user ? (nickname || user.email?.split('@')[0] || '') : null

    return { user, displayName, nicknameStatus, isLoading, signedOutUnknown, signOut }
}
