package app.strova.kotlin

import android.app.Application
import app.strova.kotlin.data.Store
import app.strova.kotlin.net.OkDownloader
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.localization.ContentCountry
import org.schabi.newpipe.extractor.localization.Localization

class StrovaApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Store.init(this)
        val region = Store.settings.value.region
        NewPipe.init(OkDownloader.instance, Localization("de", region), ContentCountry(region))
    }
}
