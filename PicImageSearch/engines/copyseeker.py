from json import loads as json_loads
from pathlib import Path
from typing import Any

from typing_extensions import override

from ..constants import COPYSEEKER_CONSTANTS
from ..model import CopyseekerResponse
from ..network import ClientManager
from ..utils import read_file
from .base import BaseSearchEngine


class Copyseeker(BaseSearchEngine[CopyseekerResponse]):
    """API client for the Copyseeker image search engine.

    Used for performing reverse image searches using Copyseeker service.

    Attributes:
        base_url (str): The base URL for Copyseeker searches.
    """

    def __init__(self, base_url: str = "https://copyseeker.net", **request_kwargs: Any):
        """Initializes a Copyseeker API client.

        Args:
            base_url (str): The base URL for Copyseeker searches.
            **request_kwargs (Any): Additional arguments for network requests.
        """
        super().__init__(base_url, **request_kwargs)

    async def _get_discovery_id(
        self,
        client,
        url: str | None = None,
        file: str | bytes | Path | None = None,
    ) -> str | None:
        """Retrieves a discovery ID using a shared AsyncClient."""
        # 1. Prime session cookies (get ARRAffinity / NEXT_LOCALE)
        await client.get(f"{self.base_url}/reverse-image-search")

        # 2. Obtain token cookie (authentication required by Copyseeker)
        token_headers = {"content-type": "text/plain;charset=UTF-8", "next-action": COPYSEEKER_CONSTANTS["SET_COOKIE_TOKEN"]}
        await client.post(
            f"{self.base_url}/reverse-image-search",
            headers=token_headers,
            content=b"[]",
        )

        discovery_id = None
        resp = None

        if url:
            data = [{"discoveryType": "ReverseImageSearch", "imageUrl": url}]
            headers = {"content-type": "text/plain;charset=UTF-8", "next-action": COPYSEEKER_CONSTANTS["URL_SEARCH_TOKEN"]}
            resp = await client.post(
                f"{self.base_url}/reverse-image-search",
                headers=headers,
                json=data,
            )

        elif file:
            files = {
                "_1_file": ("image.jpg", read_file(file), "image/jpeg"),
                "_1_discoveryType": (None, "ReverseImageSearch"),
                "0": (None, '["$K1"]'),
            }
            headers = {"next-action": COPYSEEKER_CONSTANTS["FILE_UPLOAD_TOKEN"]}
            resp = await client.post(
                f"{self.base_url}/reverse-image-search",
                headers=headers,
                files=files,
            )

        if resp:
            for line in resp.text.splitlines():
                line = line.strip()
                if line.startswith("1:{"):
                    discovery_id = json_loads(line[2:]).get("discoveryId")
                    break

        return discovery_id

    @override
    async def search(
        self,
        url: str | None = None,
        file: str | bytes | Path | None = None,
        **kwargs: Any,
    ) -> CopyseekerResponse:
        """Performs a reverse image search on Copyseeker.

        Args:
            url (Optional[str]): URL of the image to search.
            file (Union[str, bytes, Path, None]): Local image file.
            **kwargs (Any): Additional arguments passed to the parent class.

        Returns:
            CopyseekerResponse: An object containing search results and metadata.
        """
        if not url and not file:
            raise ValueError("Either 'url' or 'file' must be provided")

        # Use a single shared client so cookies persist across all requests
        async with ClientManager(
            self.client,
            self.proxies,
            self.headers,
            self.cookies,
            self.timeout,
            self.verify_ssl,
            self.http2,
        ) as client:
            discovery_id = await self._get_discovery_id(client, url, file)
            if discovery_id is None:
                return CopyseekerResponse({}, "")

            data = [{"discoveryId": discovery_id, "hasBlocker": False}]
            headers = {"content-type": "text/plain;charset=UTF-8", "next-action": COPYSEEKER_CONSTANTS["GET_RESULTS_TOKEN"]}

            resp = await client.post(
                f"{self.base_url}/reverse-image-search/discovery",
                headers=headers,
                json=data,
            )

            resp_json = {}
            for line in resp.text.splitlines():
                line = line.strip()
                if line.startswith("1:{"):
                    resp_json = json_loads(line[2:])
                    break

            return CopyseekerResponse(resp_json, resp.url)
