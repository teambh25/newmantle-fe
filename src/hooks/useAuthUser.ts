'use client'

import { createClient } from '@/utils/supabase/client'
import { hasAuthCookie } from '@/utils/authHint'
import { SESSION_WAIT_MS } from '@/utils/sessionCheck'
import { User } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'

/** 닉네임 상태. unknown: 조회 실패(DB 중단·네트워크)라 닉네임이 있는지 모른다 */
export type NicknameStatus = 'loading' | 'set' | 'missing' | 'unknown'

/** signedOutUnknown: 로그인 정보를 못 가져왔지만 세션 쿠키가 남아 있다. 로그아웃이 아니라 장애일 수 있다 */
/** 화면이 누구로 보이는지. unknown: 로그인 장애로 회원인지 모름(게임은 게스트로 나간다) */
export type Viewer = 'loading' | 'unknown' | 'guest' | 'member'

type AuthInfo = { user: User | null; nickname: string | null; nicknameStatus: NicknameStatus; signedOutUnknown?: boolean }

// 헤더의 여러 컴포넌트(계정 영역, 통계 아이콘, 설정 메뉴)와 닉네임 설정 창이 동시에 마운트되므로,
// 진행 중인 조회 하나를 같이 쓴다
let inflight: Promise<AuthInfo> | null = null

// 받아온 결과는 페이지를 옮겨도(다시 마운트) 그대로 쓴다. 이 탭의 로그인·로그아웃은 페이지를 새로 불러
// 이 값이 같이 사라지고, 다른 탭에서 세션이 바뀌면 syncSessionUser가 지운다. 닉네임 조회가 실패했거나(unknown) 장애로 로그인 정보를 못 가져왔으면(signedOutUnknown)
// 남기지 않아 다음 마운트에 다시 조회한다. 상단바만 조회에 실패하고 게임은 회원으로 하고 있을 수 있어서,
// 장애가 풀리면 새로고침 없이도 회원으로 보이게 한다
let cached: AuthInfo | null = null

/** 기억해 둔 로그인 정보를 지운다. 테스트끼리 섞이지 않게 setup.ts도 부른다 */
export function clearAuthCache() {
    cached = null
}

function fetchAuthInfo(supabase: ReturnType<typeof createClient>): Promise<AuthInfo> {
    if (!inflight) {
        inflight = (async (): Promise<AuthInfo> => {
            const { data: { user } } = await supabase.auth.getUser()
            // 세션이 정말 끝났으면 Supabase가 쿠키도 지운다. 남아 있으면 Auth 장애로 조회만 실패한 것으로 본다
            if (!user) return { user: null, nickname: null, nicknameStatus: 'missing', signedOutUnknown: hasAuthCookie(document.cookie) }
            const { data: profile, error } = await supabase.from('profiles').select('nickname').eq('id', user.id).single()
            // 프로필이 없으면 .single()이 PGRST116을 준다. 그 밖의 오류는 닉네임 유무를 모른다
            if (error && error.code !== 'PGRST116') return { user, nickname: null, nicknameStatus: 'unknown' }
            const nickname = profile?.nickname ?? null
            return { user, nickname, nicknameStatus: nickname ? 'set' : 'missing' }
        })().then((info) => {
            if (info.nicknameStatus !== 'unknown' && !info.signedOutUnknown) cached = info
            return info
        }).finally(() => {
            inflight = null
        })
    }
    return inflight
}

// 닉네임을 저장하면 마운트된 훅들이 다시 조회하지 않고 새 닉네임을 보여 준다
const nicknameListeners = new Set<(nickname: string) => void>()

// 다른 탭 때문에 다시 받은 결과를 마운트된 훅들에 넘긴다
const infoListeners = new Set<(info: AuthInfo) => void>()

// 같은 브라우저 다른 탭의 로그아웃은 Supabase가 바로 전하고, 다른 탭의 로그인(서버 경로에서 끝나 전해지지 않는다)은
// 이 탭이 다시 보일 때 Supabase가 세션을 다시 읽어 SIGNED_IN으로 알린다. SIGNED_IN은 탭이 보일 때마다 오므로
// 기억한 사용자와 다를 때만 다시 받는다. 기억한 것이 없으면(조회 중·장애) 다음 마운트의 조회에 맡긴다
function syncSessionUser(supabase: ReturnType<typeof createClient>, userId: string | null) {
    if (!cached || (cached.user?.id ?? null) === userId) return
    cached = null
    fetchAuthInfo(supabase).then((info) => infoListeners.forEach((listener) => listener(info)))
}

/** 닉네임 저장에 성공한 뒤 부른다 */
export function notifyNicknameSaved(nickname: string) {
    if (cached) cached = { ...cached, nickname, nicknameStatus: 'set' }
    nicknameListeners.forEach((listener) => listener(nickname))
}

/** 로그인 유저와 닉네임. 헤더 계정 영역·통계 아이콘·설정 메뉴·닉네임 설정 창이 같이 쓴다 */
export function useAuthUser() {
    const supabase = useMemo(() => createClient(), [])
    // 서버와 새로고침 직후에는 cached가 비어 있어 첫 그림이 서버 HTML과 같다
    const [user, setUser] = useState<User | null>(() => cached?.user ?? null)
    const [nickname, setNickname] = useState<string | null>(() => cached?.nickname ?? null)
    const [nicknameStatus, setNicknameStatus] = useState<NicknameStatus>(() => cached?.nicknameStatus ?? 'loading')
    const [isLoading, setIsLoading] = useState(() => !cached)
    const [signedOutUnknown, setSignedOutUnknown] = useState(false)

    useEffect(() => {
        let cancelled = false
        let waitTimer: ReturnType<typeof setTimeout> | undefined
        const apply = (info: AuthInfo) => {
            clearTimeout(waitTimer)
            if (cancelled) return
            setUser(info.user)
            setNickname(info.nickname)
            setNicknameStatus(info.nicknameStatus)
            setSignedOutUnknown(info.signedOutUnknown ?? false)
            setIsLoading(false)
        }
        if (!cached) {
            // 세션 확인(토큰 갱신)이 멈추면 조회가 끝나지 않아 닉네임 자리만 빈 채 설정을 열 수 없다.
            // 게임 요청이 회원에게 묻는 때와 같이 장애로 보고 ⚙를 보인다. 조회가 늦게라도 끝나면 그 결과로 바꾼다
            waitTimer = setTimeout(() => {
                if (cancelled) return
                setSignedOutUnknown(hasAuthCookie(document.cookie))
                setIsLoading(false)
            }, SESSION_WAIT_MS)
            fetchAuthInfo(supabase).then(apply)
        }
        const onSaved = (saved: string) => {
            setNickname(saved)
            setNicknameStatus('set')
        }
        nicknameListeners.add(onSaved)
        infoListeners.add(apply)
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') syncSessionUser(supabase, session?.user.id ?? null)
        })
        return () => {
            cancelled = true
            clearTimeout(waitTimer)
            nicknameListeners.delete(onSaved)
            infoListeners.delete(apply)
            subscription.unsubscribe()
        }
    }, [supabase])

    const signOut = async () => {
        // 다른 기기 세션까지 끝내면 그 기기의 상단바는 알 수 없이 게스트로 플레이하게 된다
        await supabase.auth.signOut({ scope: 'local' })
        clearAuthCache()
        window.location.reload()
    }

    // 닉네임 조회가 실패했으면 이메일 앞부분을 닉네임처럼 보이지 않는다. 닉네임이 바뀐 것으로 오해한다
    const displayName = !user ? null
        : nickname ? nickname
        : nicknameStatus === 'unknown' ? null
        : user.email?.split('@')[0] || ''

    const viewer: Viewer = isLoading ? 'loading' : user ? 'member' : signedOutUnknown ? 'unknown' : 'guest'

    return { user, viewer, displayName, nicknameStatus, isLoading, signedOutUnknown, signOut }
}
