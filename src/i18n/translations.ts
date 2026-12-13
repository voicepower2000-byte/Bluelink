import type { Language, RemoteErrorCode } from '../types';

export interface TranslationDictionary {
  brand: {
    name: string;
  };
  header: {
    statusLabel: string;
    status: {
      disconnected: string;
      waiting: string;
      connected: string;
    };
    languageSwitchLabel: string;
    languageCode: string;
    installApp: string;
    installAppLabel: string;
  };
  tabs: {
    host: string;
    client: string;
  };
  host: {
    title: string;
    subtitle: string;
    sessionIdLabel: string;
    sessionIdHint: string;
    copyId: string;
    copied: string;
    pinLabel: string;
    pinHint: string;
    pinPlaceholder: string;
    showPin: string;
    hidePin: string;
    regeneratePin: string;
    startHosting: string;
    startingHosting: string;
    stopHosting: string;
    hostingWaitingNotice: string;
    hostingConnectedNotice: string;
    localPreviewLabel: string;
    bridgeLabel: string;
    bridgeHint: string;
    bridgeDisconnected: string;
    bridgeConnected: string;
    bridgeReconnect: string;
    bridgeDownloadScript: string;
    bridgeCommandLabel: string;
    bridgeCommandCopy: string;
    bridgeCommandCopied: string;
    receivedControlsLabel: string;
    lastControlLabel: string;
    checklistTitle: string;
    checklistItems: [string, string, string];
  };
  client: {
    title: string;
    subtitle: string;
    partnerIdLabel: string;
    partnerIdPlaceholder: string;
    partnerPinLabel: string;
    partnerPinPlaceholder: string;
    connectButton: string;
    connectingButton: string;
    validationIdError: string;
    validationPinError: string;
    guideTitle: string;
    guideSteps: [string, string, string];
  };
  viewer: {
    stageTitle: string;
    connectedToLabel: string;
    fullscreenEnter: string;
    fullscreenExit: string;
    keyboardToggle: string;
    keyboardLabel: string;
    keyboardClose: string;
    inputModeMouse: string;
    inputModeTouchpad: string;
    rightClick: string;
    scrollUp: string;
    scrollDown: string;
    disconnect: string;
    waitingForVideo: string;
    mouseHint: string;
    touchpadHint: string;
    lastKeyPressed: string;
    nativeTextPlaceholder: string;
    nativeTextSend: string;
    resetZoom: string;
    collapseToolbar: string;
    expandToolbar: string;
    controlChannelDisconnected: string;
    virtualKeys: {
      esc: string;
      tab: string;
      ctrl: string;
      alt: string;
      space: string;
      enter: string;
      backspace: string;
    };
  };
  errors: Record<RemoteErrorCode, string>;
}

export const translations: Record<Language, TranslationDictionary> = {
  ar: {
    brand: {
      name: 'BlueLink',
    },
    header: {
      statusLabel: 'حالة الاتصال',
      status: {
        disconnected: 'غير متصل',
        waiting: 'بانتظار الاتصال',
        connected: 'متصل',
      },
      languageSwitchLabel: 'التبديل إلى الإنجليزية',
      languageCode: 'EN',
      installApp: 'تثبيت التطبيق',
      installAppLabel: 'تثبيت تطبيق BlueLink على جهازك',
    },
    tabs: {
      host: 'السماح بالتحكم',
      client: 'التحكم بجهاز آخر',
    },
    host: {
      title: 'مشاركة شاشة هذا الجهاز',
      subtitle:
        'زوّد الطرف الآخر برقم الجلسة ورمز المرور ليتمكن من مشاهدة شاشتك والتحكم بجهازك عبر اتصال مباشر وآمن.',
      sessionIdLabel: 'معرّف الجلسة (ID)',
      sessionIdHint: 'معرّف فريد مكوّن من 9 أرقام لهذه الجلسة',
      copyId: 'نسخ المعرّف',
      copied: 'تم النسخ',
      pinLabel: 'رمز المرور (PIN)',
      pinHint: 'رمز مكوّن من 4 إلى 6 أحرف أو أرقام يمكنك تعديله أو إعادة توليده',
      pinPlaceholder: 'أدخل 6 رموز',
      showPin: 'إظهار الرمز',
      hidePin: 'إخفاء الرمز',
      regeneratePin: 'توليد رمز جديد',
      startHosting: 'بدء الاستضافة ومشاركة الشاشة',
      startingHosting: 'جارٍ تجهيز مشاركة الشاشة...',
      stopHosting: 'إيقاف المشاركة',
      hostingWaitingNotice:
        'مشاركة الشاشة نشطة والجلسة بانتظار اتصال الطرف الآخر عبر WebRTC.',
      hostingConnectedNotice:
        'تم التحقق من رمز المرور بنجاح ويتم الآن بث شاشتك واستقبال أوامر التحكم.',
      localPreviewLabel: 'معاينة الشاشة التي تتم مشاركتها حالياً',
      bridgeLabel: 'جسر التحكم المحلي (Local Bridge)',
      bridgeHint:
        'يتصل عبر WebSocket (127.0.0.1:8765) لتنفيذ نقرات الماوس ولوحة المفاتيح على نظام التشغيل',
      bridgeDisconnected: 'غير متصل',
      bridgeConnected: 'متصل',
      bridgeReconnect: 'إعادة الاتصال بالجسر',
      bridgeDownloadScript: 'تنزيل ملف الجسر (bluelink_bridge.py)',
      bridgeCommandLabel: 'أمر التشغيل السريع في الطرفية:',
      bridgeCommandCopy: 'نسخ الأمر',
      bridgeCommandCopied: 'تم النسخ',
      receivedControlsLabel: 'الأوامر المستلمة',
      lastControlLabel: 'آخر أمر',
      checklistTitle: 'كيف تبدأ الاستضافة؟',
      checklistItems: [
        'نزّل وشغّل سكريبت الجسر المحلي على حاسوبك لتفعيل التحكم الفعلي بالماوس ولوحة المفاتيح.',
        'اضغط على بدء الاستضافة واختر الشاشة أو النافذة التي ترغب بمشاركتها.',
        'شارك معرّف الجلسة (9 أرقام) ورمز المرور مع الطرف الآخر لإتمام الاتصال.',
      ],
    },
    client: {
      title: 'الاتصال بجهاز بعيد',
      subtitle:
        'أدخل معرّف الجلسة المكوّن من 9 أرقام ورمز المرور الخاص بالجهاز المضيف للتحكم به عن بُعد.',
      partnerIdLabel: 'معرّف الجهاز الشريك',
      partnerIdPlaceholder: '123 456 789',
      partnerPinLabel: 'رمز المرور (PIN)',
      partnerPinPlaceholder: 'أدخل رمز المرور المكوّن من 6 خانات',
      connectButton: 'اتصال بالجهاز',
      connectingButton: 'جارٍ الاتصال والتحقق...',
      validationIdError: 'يرجى إدخال معرّف جلسة صحيح مكوّن من 9 أرقام.',
      validationPinError: 'يرجى إدخال رمز مرور لا يقل عن 4 خانات.',
      guideTitle: 'إرشادات الاتصال المباشر',
      guideSteps: [
        'تأكد من أن الجهاز المضيف فتح تبويب السماح بالتحكم وضغط على بدء الاستضافة.',
        'أدخل رقم الجلسة المكوّن من 9 أرقام في حقل المعرّف أعلاه.',
        'أدخل رمز المرور ثم اضغط اتصال للعرض والتحكم بالماوس ولوحة المفاتيح.',
      ],
    },
    viewer: {
      stageTitle: 'عارض سطح المكتب البعيد',
      connectedToLabel: 'متصل بالجهاز',
      fullscreenEnter: 'ملء الشاشة',
      fullscreenExit: 'إنهاء ملء الشاشة',
      keyboardToggle: 'لوحة المفاتيح',
      keyboardLabel: 'لوحة المفاتيح والكتابة المباشرة',
      keyboardClose: 'إغلاق',
      inputModeMouse: 'وضع الماوس',
      inputModeTouchpad: 'وضع لوحة اللمس',
      rightClick: 'زر أيمن',
      scrollUp: 'تمرير للأعلى',
      scrollDown: 'تمرير للأسفل',
      disconnect: 'قطع الاتصال',
      waitingForVideo: 'جارٍ استقبال بث الفيديو من الجهاز المضيف...',
      mouseHint: 'انقر للنقر الأيسر · نقر مزدوج للفتح',
      touchpadHint: 'اسحب لتحريك المؤشر · انقر للنقر الأيسر',
      lastKeyPressed: 'آخر أمر',
      nativeTextPlaceholder: 'اكتب نصاً بالعربية أو الإنجليزية عبر لوحة هاتفك...',
      nativeTextSend: 'إرسال النص',
      resetZoom: 'إعادة التكبير (1x)',
      collapseToolbar: 'إخفاء الأزرار',
      expandToolbar: 'إظهار الأزرار',
      controlChannelDisconnected: 'قناة التحكم مفصولة',
      virtualKeys: {
        esc: 'Esc',
        tab: 'Tab',
        ctrl: 'Ctrl',
        alt: 'Alt',
        space: 'مسافة',
        enter: 'Enter',
        backspace: 'حذف',
      },
    },
    errors: {
      pinTooShort:
        'يجب أن يتكوّن رمز المرور (PIN) من 4 أحرف أو أرقام على الأقل قبل بدء الاستضافة.',
      iframeBlocked:
        'مشاركة الشاشة محجوبة داخل نافذة المعاينة المدمجة (iframe). يرجى فتح التطبيق في تبويب متصفح جديد والمحاولة مرة أخرى.',
      permissionDenied:
        'تم إلغاء أو رفض إذن مشاركة الشاشة. يرجى السماح بالتقاط الشاشة للمتابعة.',
      captureUnsupported:
        'متصفحك الحالي لا يدعم ميزة التقاط الشاشة (getDisplayMedia). يرجى استخدام متصفح حديث على الحاسوب.',
      captureFailed:
        'تعذّر بدء التقاط الشاشة. يرجى التحقق من أذونات المتصفح والمحاولة مجدداً.',
      peerUnavailable:
        'تعذّر العثور على الجهاز المضيف. تأكد من صحة معرّف الجلسة وأن المضيف بدأ المشاركة.',
      connectionTimeout:
        'انتهت مهلة الاتصال (15 ثانية) دون استجابة من الجهاز المضيف. تأكد من أن الجلسة ما زالت نشطة.',
      authError:
        'رمز المرور غير صحيح. يرجى التحقق من الرمز والمحاولة مرة أخرى.',
      peerError:
        'حدث خطأ في اتصال WebRTC أو خادم الإشارات. يرجى المحاولة مرة أخرى.',
      hostDisconnected:
        'تم إنهاء الجلسة من قِبل الجهاز المضيف أو توقف بث الشاشة.',
    },
  },
  en: {
    brand: {
      name: 'BlueLink',
    },
    header: {
      statusLabel: 'Connection Status',
      status: {
        disconnected: 'Disconnected',
        waiting: 'Waiting',
        connected: 'Connected',
      },
      languageSwitchLabel: 'Switch to Arabic',
      languageCode: 'AR',
      installApp: 'Install App',
      installAppLabel: 'Install BlueLink Remote on your device',
    },
    tabs: {
      host: 'Allow Remote Control',
      client: 'Control Remote Device',
    },
    host: {
      title: 'Share This Device Screen',
      subtitle:
        'Share your Session ID and Access PIN with a trusted partner to stream your screen and accept remote control peer-to-peer.',
      sessionIdLabel: 'Session ID',
      sessionIdHint: 'Unique 9-digit session identifier for this device',
      copyId: 'Copy ID',
      copied: 'Copied',
      pinLabel: 'Access PIN',
      pinHint: '4–6 character editable passcode you can refresh anytime',
      pinPlaceholder: '6 characters',
      showPin: 'Show PIN',
      hidePin: 'Hide PIN',
      regeneratePin: 'Regenerate PIN',
      startHosting: 'Start Hosting / Share Screen',
      startingHosting: 'Preparing screen capture...',
      stopHosting: 'Stop Hosting',
      hostingWaitingNotice:
        'Screen sharing is live. Waiting for an incoming WebRTC client connection.',
      hostingConnectedNotice:
        'PIN verified. Your screen stream is live and remote control events are active.',
      localPreviewLabel: 'Live preview of your shared screen',
      bridgeLabel: 'Local Control Bridge',
      bridgeHint:
        'Connects via WebSocket (127.0.0.1:8765) to execute OS-level mouse and keyboard input',
      bridgeDisconnected: 'Disconnected',
      bridgeConnected: 'Connected',
      bridgeReconnect: 'Reconnect Bridge',
      bridgeDownloadScript: 'Download Bridge Script (bluelink_bridge.py)',
      bridgeCommandLabel: 'Quick terminal command:',
      bridgeCommandCopy: 'Copy',
      bridgeCommandCopied: 'Copied',
      receivedControlsLabel: 'Received commands',
      lastControlLabel: 'Last event',
      checklistTitle: 'Before You Start',
      checklistItems: [
        'Download and run the Local Bridge script on your laptop to enable OS mouse & keyboard control.',
        'Click Start Hosting and select the screen or window you want to share.',
        'Share the 9-digit Session ID and Access PIN with your partner to connect.',
      ],
    },
    client: {
      title: 'Connect to a Remote Device',
      subtitle:
        'Enter your partner’s 9-digit Session ID and Access PIN to stream and control their desktop.',
      partnerIdLabel: 'Partner ID',
      partnerIdPlaceholder: '123 456 789',
      partnerPinLabel: 'Access PIN',
      partnerPinPlaceholder: 'Enter 6-character PIN',
      connectButton: 'Connect',
      connectingButton: 'Connecting & verifying...',
      validationIdError: 'Please enter a valid 9-digit Partner ID.',
      validationPinError: 'Please enter a PIN of at least 4 characters.',
      guideTitle: 'Quick Connection Steps',
      guideSteps: [
        'Ask the host device to open Allow Remote Control and click Start Hosting.',
        'Type the 9-digit Session ID into the Partner ID field above.',
        'Enter the Access PIN and press Connect to launch the interactive viewer.',
      ],
    },
    viewer: {
      stageTitle: 'Remote Desktop Viewer',
      connectedToLabel: 'Connected to',
      fullscreenEnter: 'Fullscreen',
      fullscreenExit: 'Exit Fullscreen',
      keyboardToggle: 'Virtual Keyboard',
      keyboardLabel: 'Virtual & Native Keyboard',
      keyboardClose: 'Close',
      inputModeMouse: 'Mouse Mode',
      inputModeTouchpad: 'Touchpad Mode',
      rightClick: 'Right Click',
      scrollUp: 'Scroll Up',
      scrollDown: 'Scroll Down',
      disconnect: 'Disconnect',
      waitingForVideo: 'Waiting for incoming video stream from host...',
      mouseHint: 'Tap for left click · Double-tap to open',
      touchpadHint: 'Drag to move cursor · Tap to left click',
      lastKeyPressed: 'Last input',
      nativeTextPlaceholder: 'Type Arabic or English text using your phone keyboard...',
      nativeTextSend: 'Send Text',
      resetZoom: 'Reset Zoom (1x)',
      collapseToolbar: 'Hide Controls',
      expandToolbar: 'Show Controls',
      controlChannelDisconnected: 'Control channel disconnected',
      virtualKeys: {
        esc: 'Esc',
        tab: 'Tab',
        ctrl: 'Ctrl',
        alt: 'Alt',
        space: 'Space',
        enter: 'Enter',
        backspace: 'Backspace',
      },
    },
    errors: {
      pinTooShort:
        'Access PIN must be at least 4 characters long before starting hosting.',
      iframeBlocked:
        'Screen capture is blocked inside an embedded preview iframe. Please open this app in a new browser tab and try again.',
      permissionDenied:
        'Screen capture permission was denied or cancelled. Please allow screen sharing to continue.',
      captureUnsupported:
        'Your current browser does not support screen capture (getDisplayMedia). Please use a modern desktop browser.',
      captureFailed:
        'Unable to start screen capture. Please check your browser permissions and try again.',
      peerUnavailable:
        'Could not reach the host device. Verify the 9-digit Session ID and make sure the host is sharing.',
      connectionTimeout:
        'Connection timed out after 15 seconds. Ensure the host session is active and reachable.',
      authError:
        'Incorrect Access PIN. Please verify the PIN with the host and try again.',
      peerError:
        'A WebRTC or signaling error occurred. Please check your network and try again.',
      hostDisconnected:
        'The host ended the session or stopped sharing their screen.',
    },
  },
};
