# US GARLIC LAND API — Railway dağıtım imajı
#
# NEDEN DOCKERFILE: Railway'in otomatik algılaması .NET 10'u güvenilir biçimde
# kurmuyor; sürümü burada sabitliyoruz. İmaj iki aşamalı: derleme SDK ile,
# çalışma zamanı yalnızca runtime ile — yayın imajı küçük ve derleyici içermez.

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Önce yalnızca proje dosyaları kopyalanır: kaynak değişince NuGet katmanı
# önbellekten gelir, her dağıtım paketleri yeniden indirmez.
COPY USGarlicLand.slnx ./
COPY src/USGarlicLand.Domain/USGarlicLand.Domain.csproj src/USGarlicLand.Domain/
COPY src/USGarlicLand.Application/USGarlicLand.Application.csproj src/USGarlicLand.Application/
COPY src/USGarlicLand.Infrastructure/USGarlicLand.Infrastructure.csproj src/USGarlicLand.Infrastructure/
COPY src/USGarlicLand.Api/USGarlicLand.Api.csproj src/USGarlicLand.Api/
RUN dotnet restore src/USGarlicLand.Api/USGarlicLand.Api.csproj

COPY . .
RUN dotnet publish src/USGarlicLand.Api/USGarlicLand.Api.csproj -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# SkiaSharp (görsel önizleme üretimi) yerel kütüphane ister; Linux paketi
# projede referanslı ama yazı tipi/temel bağımlılıklar imajda olmalı.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libfontconfig1 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/publish ./

# Railway portu PORT değişkeniyle bildirir; sabit port dinlemek 502 verir.
ENV ASPNETCORE_URLS=http://+:${PORT:-8080}
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

# Kabuk biçimi bilinçli: ${PORT} çalışma anında çözülmeli.
CMD ASPNETCORE_URLS=http://+:${PORT:-8080} dotnet USGarlicLand.Api.dll
